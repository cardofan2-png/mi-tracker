package com.ricardo.mitracker;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.SystemClock;

import androidx.health.services.client.HealthServices;
import androidx.health.services.client.PassiveListenerCallback;
import androidx.health.services.client.PassiveListenerService;
import androidx.health.services.client.PassiveMonitoringClient;
import androidx.health.services.client.data.DataPointContainer;
import androidx.health.services.client.data.DataType;
import androidx.health.services.client.data.IntervalDataPoint;
import androidx.health.services.client.data.PassiveListenerConfig;
import androidx.wear.tiles.TileService;

import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;
import com.google.common.util.concurrent.ListenableFuture;

import org.json.JSONObject;

import java.time.Instant;
import java.util.Collections;
import java.util.concurrent.TimeUnit;

/**
 * Pasos del día medidos por el propio reloj (Health Services de Google): los guarda y los manda al teléfono (/pasos).
 * Como servicio, recibe los lotes también con la app cerrada; en pantalla, un callback los trae sin esperar al lote.
 */
public class Pasos extends PassiveListenerService {
    static final String PERMISO = Manifest.permission.ACTIVITY_RECOGNITION;

    @Override public void onNewDataPointsReceived(DataPointContainer p) { recibir(this, p); }

    static boolean permiso(Context c) { return c.checkSelfPermission(PERMISO) == PackageManager.PERMISSION_GRANTED; }

    static PassiveMonitoringClient cliente(Context c) {
        return HealthServices.getClient(c.getApplicationContext()).getPassiveMonitoringClient();
    }

    static PassiveListenerConfig config() {
        return PassiveListenerConfig.builder().setDataTypes(Collections.singleton(DataType.STEPS_DAILY)).build();
    }

    /** Registra la escucha de fondo (repetirlo solo reemplaza la anterior) y pide lo acumulado. */
    static ListenableFuture<Void> registrar(Context c) {
        ListenableFuture<Void> f = cliente(c).setPassiveListenerServiceAsync(Pasos.class, config());
        Estado.prefs(c).edit().putLong("pasosReg", System.currentTimeMillis()).apply();
        f.addListener(() -> {
            boolean mal = false;
            try { f.get(); } catch (Exception e) { mal = true; } // reloj sin Health Services, o que no acepta el registro
            boolean antes = Estado.prefs(c).getBoolean("pasosMal", false);
            Estado.prefs(c).edit().putBoolean("pasosMal", mal).apply();
            if (mal != antes) try { TileService.getUpdater(c).requestUpdate(Tile.class); } catch (Exception ignored) {} // el letrero «no se pueden medir» aparece o se quita
            if (!mal) soltar(c);
        }, Runnable::run);
        return f;
    }

    /** Pide a Health Services que entregue ya lo acumulado (Google pide usarlo con moderación). */
    static void soltar(Context c) {
        Estado.prefs(c).edit().putLong("pasosFlush", System.currentTimeMillis()).apply();
        cliente(c).flushAsync();
    }

    /** El último registro falló: se repite a los 5 min (al pedirlos el teléfono o al mirar el Tile), no a la hora. */
    static boolean reintentar(Context c) {
        if (!Estado.prefs(c).getBoolean("pasosMal", false) || !permiso(c) || !hace(c, "pasosReg", 5 * 60_000)) return false;
        registrar(c);
        return true;
    }

    static boolean hace(Context c, String k, long ms) {
        long t = System.currentTimeMillis() - Estado.prefs(c).getLong(k, 0);
        return t > ms || t < 0; // <0: el reloj atrasó la hora
    }

    /** Con la app a la vista los pasos llegan al momento. Es un canal aparte: el servicio de fondo sigue registrado. */
    static void enPantalla(Context c) {
        Context app = c.getApplicationContext();
        cliente(app).setPassiveListenerCallback(config(), new PassiveListenerCallback() {
            @Override public void onNewDataPointsReceived(DataPointContainer p) { recibir(app, p); }
        });
        registrar(app);
    }

    static void fueraDePantalla(Context c) { cliente(c).clearPassiveListenerCallbackAsync(); }

    /** Cada medición trae el total del día. Vale la más reciente por su hora de fin, no por cuándo llegó el lote. */
    static synchronized void recibir(Context c, DataPointContainer p) {
        Instant arranque = Instant.ofEpochMilli(System.currentTimeMillis() - SystemClock.elapsedRealtime());
        long ts = 0;
        int n = 0;
        for (IntervalDataPoint<Long> x : p.getData(DataType.STEPS_DAILY)) {
            long fin = x.getEndInstant(arranque).toEpochMilli();
            if (fin >= ts) { ts = fin; n = x.getValue().intValue(); }
        }
        if (!Estado.hoy().equals(Estado.dia(ts))) return; // vacío o de otro día
        SharedPreferences s = Estado.prefs(c);
        long antes = s.getLong("pasosTs", 0);
        if (ts <= antes && antes <= System.currentTimeMillis()) return; // lote viejo (un «antes» futuro es que el reloj atrasó la hora)
        boolean cambio = n != hoy(c);
        s.edit().putString("pasosDia", Estado.dia(ts)).putInt("pasosN", n).putLong("pasosTs", ts).apply();
        if (!cambio) return;
        // urgente solo si el teléfono los acaba de pedir: con su app cerrada nadie los está mirando
        enviar(c, SystemClock.elapsedRealtime() - pedido < 30_000);
        try { TileService.getUpdater(c).requestUpdate(Tile.class); } catch (Exception ignored) {}
    }

    /** Pasos de hoy medidos por el reloj; -1 si hoy aún no hay medición. */
    static int hoy(Context c) {
        SharedPreferences s = Estado.prefs(c);
        return Estado.hoy().equals(s.getString("pasosDia", "")) ? s.getInt("pasosN", -1) : -1;
    }

    /** Un solo dato que se sobrescribe: si el teléfono no está a mano, el sistema le entrega el último al volver. */
    static synchronized void enviar(Context c, boolean urgente) {
        SharedPreferences s = Estado.prefs(c);
        if (!s.contains("pasosDia")) return;
        PutDataMapRequest r = PutDataMapRequest.create("/pasos");
        r.getDataMap().putString("d", s.getString("pasosDia", ""));
        r.getDataMap().putInt("n", s.getInt("pasosN", 0));
        r.getDataMap().putLong("ts", s.getLong("pasosTs", 0));
        r.getDataMap().putLong("e", System.currentTimeMillis()); // hora de envío: un dato repetido no avisa al teléfono
        try { Wearable.getDataClient(c.getApplicationContext()).putDataItem(urgente ? r.asPutDataRequest().setUrgent() : r.asPutDataRequest()); } catch (Exception ignored) {}
    }

    /** El teléfono pide los pasos: sale ya el último dato y, si al soltar lo acumulado hay uno nuevo, sale después. */
    static void pedir(Context c, boolean ya) {
        if (!permiso(c)) return;
        pedido = SystemClock.elapsedRealtime();
        enviar(c, true);
        if (reintentar(c)) return;
        // una hora sin mediciones: puede que el registro se haya perdido (reinicio, permiso quitado y vuelto a dar). Se repite una vez por hora como máximo
        if (hace(c, "pasosTs", 3600_000) && hace(c, "pasosReg", 3600_000)) registrar(c);
        else if (ya || hace(c, "pasosFlush", 5 * 60_000)) soltar(c); // ya: abrió la app o tocó ↻; la petición de cada minuto, cada 5 min
    }
    private static volatile long pedido = -60_000;

    /** «Pasos  7.856»: el mayor entre el reloj y el teléfono. null si no hay dato ni permiso para medirlo. */
    static String linea(Context c, JSONObject d) {
        int n = Math.max(hoy(c), Estado.esHoy(d) ? d.optInt("steps", -1) : -1);
        if (n < 0 && !permiso(c)) return null;
        if (n < 0 && Estado.prefs(c).getBoolean("pasosMal", false)) return c.getString(R.string.pasos_mal);
        String t = Estado.t(c, d, "pasos", R.string.pasos); // el teléfono lo manda en minúscula
        return t.substring(0, 1).toUpperCase() + t.substring(1) + "  " + (n < 0 ? "—" : Estado.num(n, d));
    }

    /** El registro no sobrevive al reinicio del reloj; tras actualizar la app también se repite. */
    public static class Arranque extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            if (!permiso(c)) return;
            PendingResult r = goAsync();
            new Thread(() -> {
                // Health Services tarda en arrancar: 3 intentos, dentro de los 60 s que Android da a estos avisos
                for (int n = 0; n < 3; n++) {
                    try { registrar(c).get(10, TimeUnit.SECONDS); break; } catch (Exception e) { SystemClock.sleep(5000); }
                }
                r.finish();
            }).start();
        }
    }
}
