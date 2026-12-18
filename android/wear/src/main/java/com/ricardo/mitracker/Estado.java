package com.ricardo.mitracker;

import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;

import androidx.wear.tiles.TileService;
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester;

import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;

import org.json.JSONObject;

import java.io.File;
import java.nio.file.Files;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Lo que sabe el reloj: el mismo JSON que el teléfono arma para sus widgets (ya traducido) y la imagen de Moki.
 * El agua sumada en el reloj se manda al teléfono, que la mete en la misma cola del widget de agua.
 */
final class Estado {
    static final String PREFS = "mokifit_reloj";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static JSONObject data(Context c) {
        try { return new JSONObject(prefs(c).getString("data", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static String dia(long ms) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(ms)); }

    static String hoy() { return dia(System.currentTimeMillis()); }

    // los datos son del día en que el teléfono los mandó; pasada la medianoche arrancan en cero
    static boolean esHoy(JSONObject d) { return hoy().equals(d.optString("d")); }

    static boolean listo(JSONObject d) { return d.optBoolean("onb"); }

    static int meta(JSONObject d) { return d.optInt("kcalGoal", 0); }

    static int comido(JSONObject d) { return esHoy(d) ? d.optInt("kcal", 0) : 0; }

    static int quedan(JSONObject d) { return meta(d) - comido(d); }

    /** Agua de hoy: la del teléfono + la sumada en widgets/reloj que la app aún no recoge + la del reloj aún sin confirmar. */
    static int agua(Context c, JSONObject d) {
        return (esHoy(d) ? d.optInt("water", 0) + d.optInt("pend", 0) : 0) + enCamino(c);
    }

    static int metaAgua(JSONObject d) { return d.optInt("waterGoal", 2000); }

    static int vaso(JSONObject d) { return d.optInt("w1", 250); }

    /** Texto en el idioma elegido en la app (lo manda el teléfono); si aún no llegó, el del reloj. */
    static String t(Context c, JSONObject d, String k, int respaldo) {
        JSONObject L = d.optJSONObject("t");
        String s = L != null ? L.optString(k, "") : "";
        return s.isEmpty() ? c.getString(respaldo) : s;
    }

    static String etiquetaKcal(Context c, JSONObject d) {
        return quedan(d) < 0 ? t(c, d, "over", R.string.kcal_over) : t(c, d, "left", R.string.kcal_left);
    }

    static String num(int v, JSONObject d) {
        String s = String.format(Locale.US, "%,d", v);
        return "en".equals(d.optString("lang", Locale.getDefault().getLanguage())) ? s : s.replace(',', '.');
    }

    static String litros(int ml, JSONObject d) {
        String s = String.format(Locale.US, "%.2f", ml / 1000f).replaceAll("0+$", "").replaceAll("\\.$", "");
        return "en".equals(d.optString("lang")) ? s : s.replace('.', ',');
    }

    static File archivoMoki(Context c) { return new File(c.getFilesDir(), "moki.png"); }

    static byte[] mokiBytes(Context c) {
        try { File f = archivoMoki(c); return f.exists() ? Files.readAllBytes(f.toPath()) : null; } catch (Exception e) { return null; }
    }

    static Bitmap moki(Context c) {
        File f = archivoMoki(c);
        Bitmap b = f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
        return b != null ? b : BitmapFactory.decodeResource(c.getResources(), R.drawable.moki);
    }

    static PendingIntent abrir(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, Reloj.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    // ---------- Agua desde el reloj ----------

    /** Vasos de hoy que el teléfono aún no confirma: {id: {d, ml}}. */
    static JSONObject vasos(Context c) {
        try { return new JSONObject(prefs(c).getString("vasos", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static int enCamino(Context c) {
        JSONObject v = vasos(c);
        int t = 0;
        for (java.util.Iterator<String> i = v.keys(); i.hasNext(); ) {
            JSONObject x = v.optJSONObject(i.next());
            if (x != null && hoy().equals(x.optString("d"))) t += x.optInt("ml", 0);
        }
        return t;
    }

    /** Suma un vaso: se ve de inmediato y sale como dato propio con su fecha. El sistema lo guarda y lo entrega solo cuando
        el teléfono esté a mano; dos toques seguidos son dos vasos, nunca tres. */
    static void sumarAgua(Context c, boolean desdeTile) {
        JSONObject d = data(c);
        int ml = vaso(d);
        String id = java.util.UUID.randomUUID().toString();
        synchronized (Estado.class) {
            try { prefs(c).edit().putString("vasos", vasos(c).put(id, new JSONObject().put("d", hoy()).put("ml", ml)).toString()).commit(); } catch (Exception ignored) {}
        }
        enviarVaso(c, id, hoy(), ml);
        refrescar(c, !desdeTile);
    }

    static void enviarVaso(Context c, String id, String d, int ml) {
        PutDataMapRequest r = PutDataMapRequest.create("/agua/" + id);
        r.getDataMap().putString("d", d);
        r.getDataMap().putInt("ml", ml);
        r.getDataMap().putLong("ts", System.currentTimeMillis()); // un dato repetido no avisa al teléfono
        try { Wearable.getDataClient(c.getApplicationContext()).putDataItem(r.asPutDataRequest().setUrgent()); } catch (Exception ignored) {}
    }

    /** El teléfono ya sumó ese vaso. */
    static void vasoLlego(Context c, String id) {
        synchronized (Estado.class) {
            JSONObject v = vasos(c);
            v.remove(id);
            prefs(c).edit().putString("vasos", v.toString()).commit();
        }
        refrescar(c, true);
    }

    /** Al abrir: agua que dejó pendiente la versión anterior de la app del reloj. */
    static void enviarPendiente(Context c) {
        // vasos sin confirmar: se vuelven a mandar (el teléfono los suma una sola vez por id)
        JSONObject v = vasos(c);
        for (java.util.Iterator<String> i = v.keys(); i.hasNext(); ) {
            String id = i.next();
            JSONObject x = v.optJSONObject(id);
            if (x != null) enviarVaso(c, id, x.optString("d"), x.optInt("ml"));
        }
        SharedPreferences p = prefs(c);
        int ml = p.getInt("porEnviar", 0);
        if (ml <= 0) return;
        String dia = p.getString("extraDia", hoy());
        p.edit().remove("porEnviar").remove("extra").remove("extraDia").commit();
        enviarVaso(c, java.util.UUID.randomUUID().toString(), dia, Math.min(ml, 5000));
    }

    static void datosNuevos(Context c, String json) {
        prefs(c).edit().putString("data", json).apply();
        refrescar(c, true);
    }

    static void refrescar(Context c, boolean tile) {
        try { if (tile) TileService.getUpdater(c).requestUpdate(Tile.class); } catch (Exception ignored) {}
        try { ComplicationDataSourceUpdateRequester.create(c, new ComponentName(c, Complicacion.class)).requestUpdateAll(); } catch (Exception ignored) {}
    }
}
