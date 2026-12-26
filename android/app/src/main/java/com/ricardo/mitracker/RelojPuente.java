package com.ricardo.mitracker;

import android.content.Context;
import android.net.Uri;

import com.google.android.gms.wearable.Asset;
import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.DataMap;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.MessageEvent;
import com.google.android.gms.wearable.Node;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;
import com.google.android.gms.wearable.WearableListenerService;

import org.json.JSONObject;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * Puente con la app del reloj (Wear OS). Le manda los mismos datos de los widgets (/mokifit) y recibe
 * el agua que se suma en el reloj (/agua), que entra a la misma cola del widget de agua, y los pasos del día (/pasos).
 */
public class RelojPuente extends WearableListenerService {
    /** Cada vaso del reloj es un dato propio (/agua/<id> con su fecha): el sistema lo entrega aunque el teléfono estuviera lejos.
        Se suma una sola vez (por id) y se borra; ese borrado le avisa al reloj que ya llegó. */
    @Override public void onDataChanged(DataEventBuffer eventos) {
        for (DataEvent ev : eventos) if (ev.getType() == DataEvent.TYPE_CHANGED) dato(getApplicationContext(), ev.getDataItem());
    }

    private static void dato(Context c, DataItem it) {
        if ("/pasos".equals(it.getUri().getPath())) pasos(c, it); else vaso(c, it);
    }

    /** Pasos del día contados por el reloj: un solo dato que se reemplaza. No se borra (no es un vaso) ni se responde al reloj (sería un bucle). */
    private static void pasos(Context c, DataItem it) {
        DataMap m = DataMapItem.fromDataItem(it).getDataMap();
        String d = m.getString("d", "");
        int n = m.getInt("n", -1);
        long ts = m.getLong("ts", 0);
        if (!d.matches("\\d{4}-\\d{2}-\\d{2}") || n < 0 || n > 200000 || ts <= 0 || ts > System.currentTimeMillis() + 86400000L) return; // una hora muy adelantada bloquearía los datos siguientes
        Widgets.pasosReloj(c, d, n, ts, String.valueOf(it.getUri().getHost()));
    }

    /** Pide al reloj el dato fresco; llega como /pasos. ya: la persona abrió la app o tocó ↻. */
    static void pedirPasos(Context c, boolean ya) {
        try {
            Wearable.getNodeClient(c).getConnectedNodes().addOnSuccessListener(nodos -> {
                for (Node n : nodos) Wearable.getMessageClient(c).sendMessage(n.getId(), "/pasos/pedir", ya ? new byte[] { 1 } : new byte[0]);
            });
        } catch (Exception ignored) {} // sin reloj o sin servicios de Google: nada que hacer
    }

    /** La persona borró sus datos o desconectó Salud: se quita también la copia que guarda el sistema. */
    static void borrarPasos(Context c) {
        try { Wearable.getDataClient(c).deleteDataItems(new Uri.Builder().scheme("wear").path("/pasos").build()); } catch (Exception ignored) {}
    }

    private static void vaso(Context c, DataItem it) {
        Uri u = it.getUri();
        if (u.getPath() == null || !u.getPath().startsWith("/agua/")) return;
        DataMap m = DataMapItem.fromDataItem(it).getDataMap();
        int ml = m.getInt("ml", 0);
        String d = m.getString("d", "");
        if (ml > 0 && ml <= 5000 && d.matches("\\d{4}-\\d{2}-\\d{2}")) Widgets.addWater(c, ml, d, u.getLastPathSegment());
        Wearable.getDataClient(c).deleteDataItems(u);
    }

    /** Al abrir la app: vasos que llegaron cuando el teléfono aún tenía la versión anterior, y los últimos pasos del reloj. */
    static void recoger(Context c) {
        try {
            Wearable.getDataClient(c).getDataItems().addOnSuccessListener(items -> {
                try { for (DataItem it : items) dato(c, it.freeze()); } finally { items.release(); }
            });
        } catch (Exception ignored) {}
    }

    /** Ejercicio con el reloj. ini: abre MokiFit en el reloj para medir; pau, seg, fin: se lo avisa. Responde cuántos relojes a la mano tienen MokiFit con medición. */
    static void ejercicio(Context c, String op, String a, java.util.function.IntConsumer listo) {
        try {
            Wearable.getCapabilityClient(c).getCapability("mokifit_medir", com.google.android.gms.wearable.CapabilityClient.FILTER_REACHABLE).addOnSuccessListener(cap -> {
                java.util.Set<Node> nodos = cap.getNodes();
                for (Node n : nodos) try {
                    if ("ini".equals(op)) new androidx.wear.remote.interactions.RemoteActivityHelper(c, Runnable::run).startRemoteActivity(
                        new android.content.Intent(android.content.Intent.ACTION_VIEW, Uri.parse("mokifit://medir?a=" + Uri.encode(a))).addCategory(android.content.Intent.CATEGORY_BROWSABLE), n.getId());
                    else Wearable.getMessageClient(c).sendMessage(n.getId(), "/ej", op.getBytes(StandardCharsets.UTF_8));
                } catch (Exception ignored) {}
                listo.accept(nodos.size());
            }).addOnFailureListener(e -> listo.accept(0));
        } catch (Exception e) { listo.accept(0); } // sin servicios de Google
    }

    /** /vivo: pulso y calorías del ejercicio en curso (solo a la app abierta; no se guardan aquí). Relojes con la versión anterior: /agua suelto, sin fecha. */
    @Override public void onMessageReceived(MessageEvent e) {
        if ("/vivo".equals(e.getPath())) { if (e.getData() != null && e.getData().length < 500) Widgets.vivo(new String(e.getData(), StandardCharsets.UTF_8)); return; }
        if (!"/agua".equals(e.getPath())) return;
        try {
            int ml = Integer.parseInt(new String(e.getData(), StandardCharsets.UTF_8).trim());
            if (ml > 0 && ml <= 5000) Widgets.addWater(getApplicationContext(), ml); // addWater vuelve a mandar los datos al reloj
        } catch (Exception ignored) {}
    }

    /** Envía al reloj los datos del día (incluye el agua sumada desde widgets/reloj que la app aún no recoge). */
    static void enviar(Context c) {
        try {
            JSONObject d = Widgets.data(c);
            if (!Widgets.hoy().equals(d.optString("d"))) { d.put("d", Widgets.hoy()).put("kcal", 0).put("water", 0); d.remove("steps"); } // la app no se ha abierto hoy: día nuevo en cero
            d.put("pend", Widgets.pendHoy(c));
            PutDataMapRequest r = PutDataMapRequest.create("/mokifit");
            r.getDataMap().putString("data", d.toString());
            File f = new File(c.getFilesDir(), "moki.png");
            if (f.exists()) r.getDataMap().putAsset("moki", Asset.createFromBytes(Files.readAllBytes(f.toPath())));
            Wearable.getDataClient(c).putDataItem(r.asPutDataRequest().setUrgent());
        } catch (Exception ignored) {} // sin reloj o sin servicios de Google: nada que hacer
    }
}
