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
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;
import com.google.android.gms.wearable.WearableListenerService;

import org.json.JSONObject;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * Puente con la app del reloj (Wear OS). Le manda los mismos datos de los widgets (/mokifit) y recibe
 * el agua que se suma en el reloj (/agua), que entra a la misma cola del widget de agua.
 */
public class RelojPuente extends WearableListenerService {
    /** Cada vaso del reloj es un dato propio (/agua/<id> con su fecha): el sistema lo entrega aunque el teléfono estuviera lejos.
        Se suma una sola vez (por id) y se borra; ese borrado le avisa al reloj que ya llegó. */
    @Override public void onDataChanged(DataEventBuffer eventos) {
        for (DataEvent ev : eventos) if (ev.getType() == DataEvent.TYPE_CHANGED) vaso(getApplicationContext(), ev.getDataItem());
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

    /** Al abrir la app: vasos que llegaron cuando el teléfono aún tenía la versión anterior. */
    static void recoger(Context c) {
        try {
            Wearable.getDataClient(c).getDataItems().addOnSuccessListener(items -> {
                try { for (DataItem it : items) vaso(c, it.freeze()); } finally { items.release(); }
            });
        } catch (Exception ignored) {}
    }

    /** Relojes con la versión anterior: mensaje suelto, sin fecha. */
    @Override public void onMessageReceived(MessageEvent e) {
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
            if (!Widgets.hoy().equals(d.optString("d"))) d.put("d", Widgets.hoy()).put("kcal", 0).put("water", 0); // la app no se ha abierto hoy: día nuevo en cero
            d.put("pend", Widgets.pendHoy(c));
            PutDataMapRequest r = PutDataMapRequest.create("/mokifit");
            r.getDataMap().putString("data", d.toString());
            File f = new File(c.getFilesDir(), "moki.png");
            if (f.exists()) r.getDataMap().putAsset("moki", Asset.createFromBytes(Files.readAllBytes(f.toPath())));
            Wearable.getDataClient(c).putDataItem(r.asPutDataRequest().setUrgent());
        } catch (Exception ignored) {} // sin reloj o sin servicios de Google: nada que hacer
    }
}
