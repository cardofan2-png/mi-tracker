package com.ricardo.mitracker;

import android.content.Context;

import com.google.android.gms.wearable.Asset;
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
            JSONObject d = Widgets.data(c).put("pend", Widgets.pendHoy(c));
            PutDataMapRequest r = PutDataMapRequest.create("/mokifit");
            r.getDataMap().putString("data", d.toString());
            File f = new File(c.getFilesDir(), "moki.png");
            if (f.exists()) r.getDataMap().putAsset("moki", Asset.createFromBytes(Files.readAllBytes(f.toPath())));
            Wearable.getDataClient(c).putDataItem(r.asPutDataRequest().setUrgent());
        } catch (Exception ignored) {} // sin reloj o sin servicios de Google: nada que hacer
    }
}
