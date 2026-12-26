package com.ricardo.mitracker;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;

import androidx.core.app.NotificationCompat;
import androidx.health.services.client.ExerciseClient;
import androidx.health.services.client.ExerciseUpdateCallback;
import androidx.health.services.client.HealthServices;
import androidx.health.services.client.data.Availability;
import androidx.health.services.client.data.BatchingMode;
import androidx.health.services.client.data.CumulativeDataPoint;
import androidx.health.services.client.data.DataType;
import androidx.health.services.client.data.ExerciseCapabilities;
import androidx.health.services.client.data.ExerciseConfig;
import androidx.health.services.client.data.ExerciseLapSummary;
import androidx.health.services.client.data.ExerciseState;
import androidx.health.services.client.data.ExerciseType;
import androidx.health.services.client.data.ExerciseUpdate;
import androidx.health.services.client.data.SampleDataPoint;
import androidx.wear.ongoing.OngoingActivity;

import com.google.android.gms.wearable.Node;
import com.google.android.gms.wearable.Wearable;
import com.google.common.util.concurrent.ListenableFuture;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Ejercicio en vivo: mide pulso y calorías con Health Services y los manda al teléfono (/vivo) cada 2 segundos.
 * Es un servicio en primer plano: sigue midiendo con la pantalla apagada. No guarda nada: el teléfono registra el ejercicio.
 */
public class Ejercicio extends Service implements ExerciseUpdateCallback {
    static final int LIMITE = 4 * 3600; // igual que el cronómetro del teléfono: un ejercicio olvidado no gasta la batería
    static volatile Ejercicio yo;
    static volatile Runnable pintar; // pantalla abierta, si la hay
    static volatile int pulso, kcal = -1, error;
    static volatile boolean pausa, terminado;
    private static volatile long base, desde; // segundos medidos y momento en que se tomaron
    private final Handler h = new Handler(Looper.getMainLooper());
    private String id;
    private long pulsoT;
    private double k = -1;
    private int kSeg;
    private boolean corriendo;
    private long inicio, envio, pedido;

    static String permisoPulso() { return Build.VERSION.SDK_INT >= 36 ? "android.permission.health.READ_HEART_RATE" : android.Manifest.permission.BODY_SENSORS; }
    static boolean tiene(Context c, String p) { return c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
    static ExerciseClient cliente(Context c) { return HealthServices.getClient(c.getApplicationContext()).getExerciseClient(); }
    static int segundos() { return (int) ((base + (pausa || yo == null ? 0 : SystemClock.elapsedRealtime() - desde)) / 1000); }

    /** Orden del teléfono o de la pantalla: pau, seg o fin. */
    static void orden(String op) {
        Ejercicio e = yo;
        if (e == null) return;
        e.h.post(() -> {
            if (!e.corriendo) { if ("fin".equals(op)) e.cerrar(0); return; }
            try {
                if ("pau".equals(op)) cliente(e).pauseExerciseAsync();
                else if ("seg".equals(op)) cliente(e).resumeExerciseAsync();
                else if ("fin".equals(op)) { ListenableFuture<Void> f = cliente(e).endExerciseAsync(); f.addListener(() -> e.cerrar(0), e.h::post); }
            } catch (Exception x) { if ("fin".equals(op)) e.cerrar(0); }
        });
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int startId) {
        if (yo != null) return START_NOT_STICKY; // ya está midiendo
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(7, aviso(), ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH); else startForeground(7, aviso());
        } catch (Exception e) { error = R.string.ej_permiso; avisarPantalla(); stopSelf(); return START_NOT_STICKY; }
        yo = this; id = "r" + System.currentTimeMillis();
        pulso = 0; kcal = -1; error = 0; pausa = false; terminado = false; base = 0; desde = inicio = SystemClock.elapsedRealtime();
        String a = i == null ? "" : String.valueOf(i.getStringExtra("a"));
        ExerciseType t = a.equals("trotar") ? ExerciseType.RUNNING : a.equals("bici") ? ExerciseType.BIKING : a.equals("fuerza") ? ExerciseType.STRENGTH_TRAINING : ExerciseType.WALKING;
        ListenableFuture<ExerciseCapabilities> f = cliente(this).getCapabilitiesAsync();
        f.addListener(() -> { try { empezar(f.get(), t); } catch (Exception e) { cerrar(R.string.ej_no); } }, h::post);
        h.postDelayed(latido, 2000);
        return START_NOT_STICKY;
    }

    private void empezar(ExerciseCapabilities cap, ExerciseType t) {
        if (yo != this) return; // lo cerraron mientras tanto
        if (!cap.getSupportedExerciseTypes().contains(t)) t = ExerciseType.WORKOUT;
        Set<DataType<?, ?>> datos = new HashSet<>(), hay = new HashSet<>(cap.getExerciseTypeCapabilities(t).getSupportedDataTypes());
        if (tiene(this, permisoPulso()) && hay.contains(DataType.HEART_RATE_BPM)) datos.add(DataType.HEART_RATE_BPM);
        if (tiene(this, Pasos.PERMISO) && hay.contains(DataType.CALORIES_TOTAL)) datos.add(DataType.CALORIES_TOTAL);
        if (datos.isEmpty()) { cerrar(R.string.ej_no); return; }
        cliente(this).setUpdateCallback(h::post, this);
        ExerciseConfig cfg = ExerciseConfig.builder(t).setDataTypes(datos).setIsAutoPauseAndResumeEnabled(false).setIsGpsEnabled(false).build();
        pedido = System.currentTimeMillis();
        ListenableFuture<Void> f = cliente(this).startExerciseAsync(cfg);
        f.addListener(() -> {
            try { f.get(); } catch (Exception e) { cerrar(R.string.ej_no); return; }
            corriendo = true;
            if (yo != this) { cliente(this).endExerciseAsync(); return; } // «Terminar» llegó antes de que arrancara
            // con la pantalla apagada el reloj junta los datos: se le pide el pulso cada 5 segundos si lo permite
            if (cap.getSupportedBatchingModeOverrides().contains(BatchingMode.HEART_RATE_5_SECONDS))
                cliente(this).overrideBatchingModesForActiveExerciseAsync(Collections.singleton(BatchingMode.HEART_RATE_5_SECONDS));
        }, h::post);
    }

    @Override public void onExerciseUpdateReceived(ExerciseUpdate u) {
        // Health Services entrega primero el final del ejercicio anterior (p. ej. si la app se cerró a medias): no es de este
        if (!corriendo || u.getStartTime() != null && u.getStartTime().toEpochMilli() < pedido - 1000) return;
        ExerciseState e = u.getExerciseStateInfo().getState();
        if (e.isEnded()) { cerrar(0); return; } // también si otra app empezó un ejercicio
        pausa = e.isPaused();
        ExerciseUpdate.ActiveDurationCheckpoint c = u.getActiveDurationCheckpoint();
        if (c != null) { base = c.getActiveDuration().toMillis() + (pausa ? 0 : Math.max(0, System.currentTimeMillis() - c.getTime().toEpochMilli())); desde = SystemClock.elapsedRealtime(); }
        List<SampleDataPoint<Double>> p = u.getLatestMetrics().getData(DataType.HEART_RATE_BPM);
        if (!p.isEmpty()) {
            int v = (int) Math.round(p.get(p.size() - 1).getValue());
            if (v > 30 && v < 240) { pulso = v; pulsoT = SystemClock.elapsedRealtime(); }
        }
        CumulativeDataPoint<Double> q = u.getLatestMetrics().getData(DataType.CALORIES_TOTAL);
        if (q != null) { k = q.getTotal(); kSeg = segundos(); kcal = (int) Math.round(k); }
        if (SystemClock.elapsedRealtime() - envio > 1500) enviar(false); // con la pantalla apagada el latido se atrasa: sale con el dato
        avisarPantalla();
    }
    @Override public void onLapSummaryReceived(ExerciseLapSummary l) {}
    @Override public void onRegistered() {}
    @Override public void onRegistrationFailed(Throwable t) { if (corriendo) try { cliente(this).endExerciseAsync(); } catch (Exception ignored) {} cerrar(R.string.ej_no); }
    @Override public void onAvailabilityChanged(DataType<?, ?> d, Availability a) {}

    private final Runnable latido = new Runnable() {
        @Override public void run() {
            if (yo != Ejercicio.this) return;
            if (SystemClock.elapsedRealtime() - inicio > LIMITE * 1000L) { orden("fin"); return; }
            if (SystemClock.elapsedRealtime() - pulsoT > 15_000) pulso = 0; // un pulso viejo no se muestra como actual
            if (SystemClock.elapsedRealtime() - envio > 1500) enviar(false);
            avisarPantalla();
            h.postDelayed(this, 2000);
        }
    };

    /** {i, h, k, b, s, p}: k son las calorías totales (b: incluyen el gasto en reposo, que el teléfono resta) medidas hasta el segundo s. */
    private void enviar(boolean fin) {
        envio = SystemClock.elapsedRealtime();
        try {
            JSONObject j = new JSONObject().put("i", id).put("h", pulso).put("b", 1).put("s", kSeg).put("p", pausa);
            if (k >= 0) j.put("k", Math.round(k * 10) / 10.0);
            if (fin) j.put("fin", 1);
            byte[] b = j.toString().getBytes(StandardCharsets.UTF_8);
            Context c = getApplicationContext();
            Wearable.getNodeClient(c).getConnectedNodes().addOnSuccessListener(ns -> { for (Node n : ns) Wearable.getMessageClient(c).sendMessage(n.getId(), "/vivo", b); });
        } catch (Exception ignored) {}
    }

    private void avisarPantalla() { Runnable r = pintar; if (r != null) h.post(r); }

    private void cerrar(int err) {
        if (yo != this) return;
        base = segundos() * 1000L; yo = null; error = err; terminado = err == 0;
        h.removeCallbacks(latido);
        enviar(true);
        try { cliente(this).clearUpdateCallbackAsync(this); } catch (Exception ignored) {}
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
        avisarPantalla();
    }

    @Override public void onDestroy() {
        if (yo == this) { if (corriendo) try { cliente(this).endExerciseAsync(); } catch (Exception ignored) {} cerrar(0); }
        super.onDestroy();
    }

    private Notification aviso() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("ejercicio", getString(R.string.ej_canal), NotificationManager.IMPORTANCE_LOW));
        PendingIntent abrir = PendingIntent.getActivity(this, 0, new Intent(this, Medir.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, "ejercicio").setSmallIcon(R.drawable.ic_ejercicio).setContentTitle("MokiFit")
            .setContentText(getString(R.string.ej_midiendo)).setContentIntent(abrir).setOngoing(true).setCategory(NotificationCompat.CATEGORY_WORKOUT);
        new OngoingActivity.Builder(getApplicationContext(), 7, b).setStaticIcon(R.drawable.ic_ejercicio).setTouchIntent(abrir).build().apply(getApplicationContext());
        return b.build();
    }
}
