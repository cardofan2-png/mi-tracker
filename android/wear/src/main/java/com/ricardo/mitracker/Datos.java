package com.ricardo.mitracker;

import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.wearable.Asset;
import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataMap;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.MessageEvent;
import com.google.android.gms.wearable.Wearable;
import com.google.android.gms.wearable.WearableListenerService;

import java.io.FileOutputStream;
import java.io.InputStream;

/** Recibe del teléfono los datos del día (/mokifit): JSON de los widgets + imagen de Moki. */
public class Datos extends WearableListenerService {
    @Override public void onMessageReceived(MessageEvent m) {
        if ("/ej".equals(m.getPath()) && m.getData() != null) Ejercicio.orden(new String(m.getData(), java.nio.charset.StandardCharsets.UTF_8));
        if ("/pasos/pedir".equals(m.getPath())) Pasos.pedir(this, m.getData() != null && m.getData().length > 0);
    }

    @Override public void onDataChanged(DataEventBuffer eventos) {
        for (DataEvent ev : eventos) {
            String ruta = ev.getDataItem().getUri().getPath();
            if (ruta != null && ruta.startsWith("/agua/")) { // el teléfono borra el vaso cuando ya lo sumó
                if (ev.getType() == DataEvent.TYPE_DELETED) Estado.vasoLlego(this, ev.getDataItem().getUri().getLastPathSegment());
                continue;
            }
            if (ev.getType() != DataEvent.TYPE_CHANGED || !"/mokifit".equals(ev.getDataItem().getUri().getPath())) continue;
            DataMap m = DataMapItem.fromDataItem(ev.getDataItem()).getDataMap();
            Asset a = m.getAsset("moki");
            if (a != null) {
                // estamos en un hilo de fondo del servicio: se puede esperar la descarga
                try (InputStream in = Tasks.await(Wearable.getDataClient(this).getFdForAsset(a)).getInputStream();
                     FileOutputStream out = new FileOutputStream(Estado.archivoMoki(this))) {
                    byte[] buf = new byte[8192];
                    for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                } catch (Exception ignored) {}
            }
            Estado.datosNuevos(this, m.getString("data", "{}"));
        }
    }
}
