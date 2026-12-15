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
    static final int DORMIDO = 50;    // confianza de sueño (0-100) desde la que no se avisa
    static final int SEGUIDOS = 3;    // avisos seguidos sin moverse; luego calla hasta que se mueva (teléfono olvidado en la mesa)

    @Override public void onReceive(Context c, Intent i) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("on", false)) return;
        if (SENAL.equals(i.getAction())) { senal(p, i); return; }
        if (!permiso(c)) { apagar(c); return; }
        if (!REVISAR.equals(i.getAction())) { p.edit().putLong("alta", System.currentTimeMillis()).putBoolean("enMov", false).apply(); suscribir(c); } // reinicio o actualización
        PendingResult r = goAsync();
        revisar(c.getApplicationContext(), r::finish);
    }

    /** Sueño (cada ~10 min) y cambios de actividad que manda Google Play Services. */
    static void senal(SharedPreferences p, Intent i) {
        SharedPreferences.Editor e = p.edit();
        if (SleepClassifyEvent.hasEvents(i)) {
            List<SleepClassifyEvent> l = SleepClassifyEvent.extractEvents(i);
            if (!l.isEmpty()) {
                SleepClassifyEvent s = l.get(l.size() - 1);
                e.putLong("suenoT", s.getTimestampMillis()).putInt("suenoC", s.getConfidence());
                if (s.getConfidence() >= DORMIDO) e.putLong("dormido", s.getTimestampMillis());
            }
        }
        if (ActivityTransitionResult.hasResult(i)) {
            ActivityTransitionResult r = ActivityTransitionResult.extractResult(i);
            if (r != null) for (ActivityTransitionEvent t : r.getTransitionEvents())
                e.putBoolean("enMov", t.getTransitionType() == ActivityTransition.ACTIVITY_TRANSITION_ENTER).putLong("mov", System.currentTimeMillis());
        }
        e.apply();
    }

    static boolean encender(Context c, JSONObject o) {
        if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(c, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) != ConnectionResult.SUCCESS) return false;
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor e = p.edit();
        if (!p.getBoolean("on", false)) e.clear().putLong("alta", System.currentTimeMillis());
        e.putBoolean("on", true).putInt("min", Math.max(15, o.optInt("min", 45))).putInt("desde", o.optInt("desde", 480)).putInt("hasta", o.optInt("hasta", 1260))
            .putLong("pausa", o.optLong("pausa", 0)).putString("titulo", o.optString("titulo")).putString("cuerpo", o.optString("cuerpo")).apply();
        suscribir(c);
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
    static void suscribir(Context c) {
        FitnessLocal.getLocalRecordingClient(c).subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA);
        List<ActivityTransition> l = new ArrayList<>();
        for (int a : new int[] { DetectedActivity.WALKING, DetectedActivity.RUNNING, DetectedActivity.ON_BICYCLE, DetectedActivity.IN_VEHICLE })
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
        try {
            LocalDataReadRequest q = new LocalDataReadRequest.Builder().aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
                .bucketByTime(5, TimeUnit.MINUTES).setTimeRange(ahora - 24 * 60 * MIN, ahora, TimeUnit.MILLISECONDS).build();
            FitnessLocal.getLocalRecordingClient(c).readData(q).addOnSuccessListener(r -> {
                int total = 0;
                long ultimo = 0;
                for (LocalBucket b : r.getBuckets()) {
                    int n = 0;
                    for (LocalDataSet s : b.getDataSets()) for (LocalDataPoint d : s.getDataPoints()) n += d.getValue(LocalField.FIELD_STEPS).asInt();
                    total += n;
                    if (n >= PASOS) ultimo = Math.min(ahora, b.getEndTime(TimeUnit.MILLISECONDS));
                }
                decidir(c, ahora, total, ultimo);
                fin.run();
            }).addOnFailureListener(e -> { programar(c, ahora + min * MIN); fin.run(); });
        } catch (Exception e) { programar(c, ahora + min * MIN); fin.run(); }
    }

    static void decidir(Context c, long ahora, int total, long pasos) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("on", false)) return;
        long espera = p.getInt("min", 45) * MIN, aviso = p.getLong("aviso", 0), mov = Math.max(pasos, p.getLong("mov", 0));
        if (p.getBoolean("enMov", false) && ahora - p.getLong("mov", 0) < 180 * MIN) mov = ahora; // sigue en movimiento (tope 3 h por si se pierde la señal de fin)
        long inicio = inicioVentana(ahora, p.getInt("desde", 480), p.getInt("hasta", 1260));
        if (inicio > ahora) { programar(c, inicio + espera); return; } // horario de sueño
        if (mov > aviso) p.edit().putInt("seguidos", 0).apply();
        // El tiempo quieto empieza en lo último que pasó: moverse, dormir, pausar, empezar el día, activar la alerta o el aviso anterior
        long base = Math.max(Math.max(Math.max(mov, inicio), Math.max(p.getLong("alta", 0), aviso)), Math.max(p.getLong("pausa", 0), p.getLong("dormido", 0)));
        if (ahora - base < espera - MIN) { programar(c, Math.max(base + espera, ahora + 5 * MIN)); return; }
        // total == 0 en 24 h: el contador de pasos no funciona en este teléfono; mejor callar que avisar en falso
        boolean fresco = ahora - p.getLong("suenoT", 0) < 25 * MIN;
        boolean usando = ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive();
        if (total == 0 || (!usando && !(fresco && p.getInt("suenoC", 100) < DORMIDO))) { programar(c, ahora + 10 * MIN); return; } // sin certeza de que esté despierto, espera
        int s = mov > aviso ? 0 : p.getInt("seguidos", 0);
        if (s < SEGUIDOS) avisar(c, p);
        p.edit().putLong("aviso", ahora).putInt("seguidos", s + 1).apply();
        programar(c, ahora + espera);
    }

    static void avisar(Context c, SharedPreferences p) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (!nm.areNotificationsEnabled()) return;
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
