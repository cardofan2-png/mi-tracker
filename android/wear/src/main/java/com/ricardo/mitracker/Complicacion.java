package com.ricardo.mitracker;

import android.content.Context;

import androidx.wear.watchface.complications.data.ComplicationData;
import androidx.wear.watchface.complications.data.ComplicationType;
import androidx.wear.watchface.complications.data.NoDataComplicationData;
import androidx.wear.watchface.complications.data.PlainComplicationText;
import androidx.wear.watchface.complications.data.RangedValueComplicationData;
import androidx.wear.watchface.complications.data.ShortTextComplicationData;
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceService;
import androidx.wear.watchface.complications.datasource.ComplicationRequest;

import org.json.JSONObject;

/** Complicación para la esfera del reloj: calorías que quedan hoy (como número o como anillo de avance). */
public class Complicacion extends ComplicationDataSourceService {
    @Override public void onComplicationRequest(ComplicationRequest r, ComplicationRequestListener l) {
        JSONObject d = Estado.data(this);
        ComplicationData c = Estado.listo(d)
                ? armar(this, r.getComplicationType(), Estado.comido(d), Estado.meta(d), (Estado.quedan(d) < 0 ? "+" : "") + Estado.num(Math.abs(Estado.quedan(d)), d), Estado.etiquetaKcal(this, d))
                : armar(this, r.getComplicationType(), 0, 1, "MF", getString(R.string.abrir));
        try { l.onComplicationData(c); } catch (Exception ignored) {}
    }

    @Override public ComplicationData getPreviewData(ComplicationType tipo) {
        return armar(this, tipo, 1150, 1800, "650", getString(R.string.kcal_left));
    }

    static ComplicationData armar(Context c, ComplicationType tipo, int comido, int meta, String texto, String etiqueta) {
        PlainComplicationText txt = new PlainComplicationText.Builder(texto).build();
        PlainComplicationText desc = new PlainComplicationText.Builder(texto + " " + etiqueta).build();
        PlainComplicationText titulo = new PlainComplicationText.Builder("kcal").build();
        if (tipo == ComplicationType.RANGED_VALUE) {
            float max = Math.max(1, meta);
            return new RangedValueComplicationData.Builder(Math.max(0, Math.min(comido, max)), 0f, max, desc)
                    .setText(txt).setTitle(titulo).setTapAction(Estado.abrir(c)).build();
        }
        if (tipo == ComplicationType.SHORT_TEXT) {
            return new ShortTextComplicationData.Builder(txt, desc).setTitle(titulo).setTapAction(Estado.abrir(c)).build();
        }
        return new NoDataComplicationData();
    }
}
