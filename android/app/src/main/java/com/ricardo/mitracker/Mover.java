package com.ricardo.mitracker;

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.fitness.FitnessLocal;
import com.google.android.gms.fitness.LocalRecordingClient;
import com.google.android.gms.fitness.data.LocalBucket;
import com.google.android.gms.fitness.data.LocalDataPoint;
import com.google.android.gms.fitness.data.LocalDataSet;
import com.google.android.gms.fitness.data.LocalDataType;
import com.google.android.gms.fitness.data.LocalField;
import com.google.android.gms.fitness.request.LocalDataReadRequest;
import com.google.android.gms.location.ActivityRecognition;
import com.google.android.gms.location.ActivityRecognitionClient;
import com.google.android.gms.location.ActivityTransition;
import com.google.android.gms.location.ActivityTransitionEvent;
import com.google.android.gms.location.ActivityTransitionRequest;
import com.google.android.gms.location.ActivityTransitionResult;
import com.google.android.gms.location.DetectedActivity;
import com.google.android.gms.location.SleepClassifyEvent;
import com.google.android.gms.location.SleepSegmentRequest;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Alerta de movimiento: avisa solo si la persona lleva «min» minutos despierta y sin ningún movimiento, dentro de su horario.
 * Movimiento = pasos (Recording API) o caminar, correr, bicicleta o vehículo (Activity Transition). Sueño y siestas = Sleep API.
 * Todo se calcula y se queda en el teléfono. Se despierta con una alarma aproximada justo cuando se cumpliría el tiempo.
 */
public class Mover extends BroadcastReceiver {
    static final String CANAL = "moki-mover", REVISAR = "com.ricardo.mitracker.MOVER_REVISAR", SENAL = "com.ricardo.mitracker.MOVER_SENAL";
    static final int ID = 590; // fuera de los ids de los recordatorios de la app
    static final long MIN = 60000L;
    static final int PASOS = 20;      // pasos en 5 min que cuentan como levantarse
    static final int DORMIDO = 30;    // confianza de sueño (0-100) desde la que no se avisa: ante la duda, calla
    static final int[] ACTIVIDADES = { DetectedActivity.WALKING, DetectedActivity.RUNNING, DetectedActivity.ON_BICYCLE, DetectedActivity.IN_VEHICLE };
    static final int SEGUIDOS = 3;    // avisos seguidos sin moverse; luego calla hasta que se mueva (teléfono olvidado en la mesa)

    @Override public void onReceive(Context c, Intent i) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("on", false)) return;
        if (SENAL.equals(i.getAction())) { senal(p, i); return; }
        if (!permiso(c)) { apagar(c); return; }
        if (!REVISAR.equals(i.getAction())) { p.edit().putLong("alta", System.currentTimeMillis()).apply(); for (int a : ACTIVIDADES) p.edit().remove("act" + a).apply(); suscribir(c, true); } // reinicio o actualización
        PendingResult r = goAsync();
        revisar(c.getApplicationContext(), r::finish);
    }

    /** Sueño (cada ~10 min) y cambios de actividad que manda Google Play Services. */
    static void senal(SharedPreferences p, Intent i) {
        SharedPreferences.Editor e = p.edit();
        if (SleepClassifyEvent.hasEvents(i)) {
            long t = p.getLong("suenoT", 0), d = p.getLong("dormido", 0);
            for (SleepClassifyEvent s : SleepClassifyEvent.extractEvents(i)) { // pueden llegar varios juntos al despertar
                if (s.getTimestampMillis() >= t) { t = s.getTimestampMillis(); e.putLong("suenoT", t).putInt("suenoC", s.getConfidence()); }
                if (s.getConfidence() >= DORMIDO) d = Math.max(d, s.getTimestampMillis());
            }
            e.putLong("dormido", d);
        }
        if (ActivityTransitionResult.hasResult(i)) {
            ActivityTransitionResult r = ActivityTransitionResult.extractResult(i);
            if (r != null) for (ActivityTransitionEvent t : r.getTransitionEvents())
                e.putLong("act" + t.getActivityType(), t.getTransitionType() == ActivityTransition.ACTIVITY_TRANSITION_ENTER ? System.currentTimeMillis() : 0).putLong("mov", System.currentTimeMillis());
        }
        e.apply();
    }

    static boolean encender(Context c, JSONObject o) {
        if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(c, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) != ConnectionResult.SUCCESS) return false;
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor e = p.edit();
        boolean nueva = !p.getBoolean("on", false);
        if (nueva) e.clear().putLong("alta", System.currentTimeMillis());
        e.putBoolean("on", true).putInt("min", Math.max(15, o.optInt("min", 45))).putInt("desde", o.optInt("desde", 480)).putInt("hasta", o.optInt("hasta", 1260))
            .putLong("pausa", o.optLong("pausa", 0)).putString("titulo", o.optString("titulo")).putString("cuerpo", o.optString("cuerpo")).apply();
        suscribir(c, nueva);
        revisar(c.getApplicationContext(), () -> {});
        return true;
    }

    @SuppressLint("MissingPermission")
    static void apagar(Context c) {
        boolean on = prefs(c).getBoolean("on", false);
        prefs(c).edit().clear().apply();
        alarmas(c).cancel(intento(c, REVISAR, 591));
        if (!on || !permiso(c)) return;
        FitnessLocal.getLocalRecordingClient(c).unsubscribe(LocalDataType.TYPE_STEP_COUNT_DELTA);
        ActivityRecognitionClient a = ActivityRecognition.getClient(c);
        a.removeActivityTransitionUpdates(intento(c, SENAL, 592));
        a.removeSleepSegmentUpdates(intento(c, SENAL, 593));
    }

    @SuppressLint("MissingPermission")
    static void suscribir(Context c, boolean pasos) {
        if (pasos) FitnessLocal.getLocalRecordingClient(c).subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA); // renovarla borra el historial: solo al activar o reiniciar
        prefs(c).edit().putLong("suscrito", System.currentTimeMillis()).apply();
        List<ActivityTransition> l = new ArrayList<>();
        for (int a : ACTIVIDADES)
            for (int t : new int[] { ActivityTransition.ACTIVITY_TRANSITION_ENTER, ActivityTransition.ACTIVITY_TRANSITION_EXIT })
                l.add(new ActivityTransition.Builder().setActivityType(a).setActivityTransition(t).build());
        ActivityRecognitionClient a = ActivityRecognition.getClient(c);
        a.requestActivityTransitionUpdates(new ActivityTransitionRequest(l), intento(c, SENAL, 592));
        a.requestSleepSegmentUpdates(intento(c, SENAL, 593), SleepSegmentRequest.getDefaultSleepSegmentRequest());
    }

    @SuppressLint("MissingPermission")
    static void revisar(Context c, Runnable fin) {
        long ahora = System.currentTimeMillis();
        int min = prefs(c).getInt("min", 45);
        programar(c, ahora + 15 * MIN); // respaldo: si Android cierra el proceso antes de la respuesta, la vigilancia sigue
        if (ahora - prefs(c).getLong("suscrito", 0) > 24 * 60 * MIN) suscribir(c, false); // por si la suscripción falló o caducó
        try {
            LocalDataReadRequest q = new LocalDataReadRequest.Builder().aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
                .bucketByTime(5, TimeUnit.MINUTES).setTimeRange(ahora - 24 * 60 * MIN, ahora, TimeUnit.MILLISECONDS).build();
            FitnessLocal.getLocalRecordingClient(c).readData(q).addOnSuccessListener(r -> {
                int total = 0, previo = 0;
                long ultimo = 0;
                for (LocalBucket b : r.getBuckets()) {
                    int n = 0;
                    for (LocalDataSet s : b.getDataSets()) for (LocalDataPoint d : s.getDataPoints()) n += d.getValue(LocalField.FIELD_STEPS).asInt();
                    total += n;
                    if (n > 0 && n + previo >= PASOS) ultimo = Math.min(ahora, b.getEndTime(TimeUnit.MILLISECONDS));
                    previo = n;
                }
                decidir(c, ahora, total, ultimo);
                fin.run();
            }).addOnFailureListener(e -> { programar(c, ahora + min * MIN); fin.run(); });
        } catch (Exception e) { programar(c, ahora + min * MIN); fin.run(); }
    }

    static void decidir(Context c, long ahora, int total, long pasos) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("on", false)) return;
        if (total > 0) p.edit().putLong("cuenta", ahora).putLong("mov", Math.max(pasos, p.getLong("mov", 0))).apply();
        long espera = p.getInt("min", 45) * MIN, aviso = p.getLong("aviso", 0), mov = p.getLong("mov", 0);
        for (int a : ACTIVIDADES) if (ahora - p.getLong("act" + a, 0) < 8 * 60 * MIN) mov = ahora; // sigue en movimiento (tope 8 h por si se pierde la señal de fin)
        long inicio = inicioVentana(ahora, p.getInt("desde", 480), p.getInt("hasta", 1260));
        if (inicio > ahora) { programar(c, inicio + espera); return; } // horario de sueño
        if (mov > aviso) p.edit().putInt("seguidos", 0).apply();
        // El tiempo quieto empieza en lo último que pasó: moverse, dormir, pausar, empezar el día, activar la alerta o el aviso anterior
        long base = Math.max(Math.max(Math.max(mov, inicio), Math.max(p.getLong("alta", 0), aviso)), Math.max(p.getLong("pausa", 0), Math.max(p.getLong("dormido", 0), p.getLong("dudoso", 0))));
        if (ahora - base < espera - MIN) { programar(c, Math.max(base + espera, ahora + 5 * MIN)); return; }
        // Sin pasos en 24 h: el contador no funciona en este teléfono; mejor callar que avisar en falso
        if (ahora - p.getLong("cuenta", 0) > 24 * 60 * MIN) { programar(c, ahora + 15 * MIN); return; }
        boolean usando = ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive();
        boolean despierto = ahora - p.getLong("suenoT", 0) < 15 * MIN && p.getInt("suenoC", 100) < DORMIDO;
        if (!usando && !despierto) { // pudo quedarse dormido: el tiempo quieto vuelve a empezar desde aquí
            p.edit().putLong("dudoso", ahora).apply();
            programar(c, ahora + espera);
            return;
        }
        int s = mov > aviso ? 0 : p.getInt("seguidos", 0);
        if (s < SEGUIDOS && avisar(c, p)) s++;
        p.edit().putLong("aviso", ahora).putInt("seguidos", s).apply();
        programar(c, ahora + espera);
    }

    static boolean avisar(Context c, SharedPreferences p) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (!nm.areNotificationsEnabled()) return false;
        if (nm.getNotificationChannel(CANAL) == null) { // normalmente ya lo creó la app, traducido
            android.app.NotificationChannel k = new android.app.NotificationChannel(CANAL, p.getString("titulo", "MokiFit"), NotificationManager.IMPORTANCE_HIGH);
            k.enableVibration(true);
            nm.createNotificationChannel(k);
        }
        String t = p.getString("cuerpo", "");
        nm.notify(ID, new NotificationCompat.Builder(c, CANAL).setSmallIcon(R.drawable.ic_stat_notify).setColor(0xFF157A45)
            .setContentTitle(p.getString("titulo", "MokiFit")).setContentText(t).setStyle(new NotificationCompat.BigTextStyle().bigText(t))
            .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).setContentIntent(Widgets.abrir(c, "mover", 594)).build());
        Widgets.Bridge b = Widgets.puente.get();
        if (b != null) b.avisarMover(); // app abierta: alerta verde en pantalla
        return true;
    }

    /** Inicio de la jornada en curso, o el próximo inicio si ahora es horario de sueño. La jornada puede cruzar la medianoche. */
    static long inicioVentana(long ahora, int desde, int hasta) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(ahora);
        int m = k.get(Calendar.HOUR_OF_DAY) * 60 + k.get(Calendar.MINUTE);
        boolean dentro = desde <= hasta ? m >= desde && m < hasta : m >= desde || m < hasta;
        k.set(Calendar.HOUR_OF_DAY, desde / 60);
        k.set(Calendar.MINUTE, desde % 60);
        k.set(Calendar.SECOND, 0);
        k.set(Calendar.MILLISECOND, 0);
        if (dentro && m < desde) k.add(Calendar.DAY_OF_MONTH, -1);
        if (!dentro && m >= desde) k.add(Calendar.DAY_OF_MONTH, 1);
        return k.getTimeInMillis();
    }

    static boolean permiso(Context c) {
        return Build.VERSION.SDK_INT < 29 || c.checkSelfPermission("android.permission.ACTIVITY_RECOGNITION") == PackageManager.PERMISSION_GRANTED;
    }

    static void programar(Context c, long t) { alarmas(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, intento(c, REVISAR, 591)); }

    static AlarmManager alarmas(Context c) { return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); }

    // Google Play Services escribe los datos dentro del intento: por eso es modificable (y explícito a esta clase)
    static PendingIntent intento(Context c, String accion, int rc) {
        return PendingIntent.getBroadcast(c, rc, new Intent(c, Mover.class).setAction(accion),
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("mokifit_mover", Context.MODE_PRIVATE); }
}
