package com.ricardo.mitracker;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.net.Uri;
import android.util.Base64;
import android.widget.RemoteViews;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.PermissionState;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.lang.ref.WeakReference;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Widgets de la pantalla de inicio (Calorías, Agua y Moki hoy).
 * La app (vista web) calcula todo y lo manda ya traducido con el puente {@link Bridge};
 * los widgets solo lo pintan. El agua que se suma desde el widget queda "pendiente"
 * hasta que la app la recoge (y la guarda en su historial y en Health Connect).
 */
public class Widgets {
    static final String PREFS = "mokifit_widgets", ACT_AGUA = "com.ricardo.mitracker.AGUA";
    static WeakReference<Bridge> puente = new WeakReference<>(null);

    // ---------- Puente con la app ----------
    @CapacitorPlugin(name = "MokiWidgets", permissions = @Permission(alias = "pasos", strings = { "android.permission.ACTIVITY_RECOGNITION" }))
    public static class Bridge extends com.getcapacitor.Plugin {
        @Override public void load() { puente = new WeakReference<>(this); RelojPuente.recoger(getContext().getApplicationContext()); }

        /** data: JSON con los valores del día; moki / mokiSed / mokiOk (agua cumplida): PNG en base64 (solo cuando cambian). */
        @PluginMethod public void update(PluginCall call) {
            Context c = getContext();
            try {
                prefs(c).edit().putString("data", call.getString("data", "{}")).apply();
                savePng(c, "moki.png", call.getString("moki"));
                savePng(c, "moki_sed.png", call.getString("mokiSed"));
                savePng(c, "moki_ok.png", call.getString("mokiOk"));
                refreshAll(c);
                call.resolve();
            } catch (Exception e) { call.reject(e.getMessage()); }
        }

        /** Entrega el agua sumada desde el widget y la borra: [{d:'2026-11-28', ml:250}, …] */
        @PluginMethod public void takeWater(PluginCall call) {
            JSObject r = new JSObject();
            synchronized (Widgets.class) { // sin esto, un vaso sumado justo ahora se perdía o se contaba dos veces
                SharedPreferences p = prefs(getContext());
                r.put("items", p.getString("pend", "[]"));
                p.edit().remove("pend").commit();
            }
            call.resolve(r);
        }

        /** Últimos pasos que mandó el reloj: {d, n, ts}, o {} si no hay. pedir: pide el dato fresco (llega con el evento «pasos»). borrar: los olvida; con «no» tampoco guarda los que sigan llegando, hasta el próximo pedir. */
        @PluginMethod public void pasosReloj(PluginCall call) {
            Context c = getContext().getApplicationContext();
            if (Boolean.TRUE.equals(call.getBoolean("borrar", false))) {
                synchronized (Widgets.class) { prefs(c).edit().remove("pasos").putBoolean("pasosNo", Boolean.TRUE.equals(call.getBoolean("no", false))).commit(); }
                RelojPuente.borrarPasos(c); call.resolve(); return;
            }
            if (Boolean.TRUE.equals(call.getBoolean("pedir", false))) { prefs(c).edit().remove("pasosNo").apply(); RelojPuente.pedirPasos(c, Boolean.TRUE.equals(call.getBoolean("ya", false))); }
            call.resolve(pasosGuardados(c));
        }

        /** Barras del sistema con el tema de la app: oscuro = íconos blancos; color = fondo detrás de las barras. */
        @PluginMethod public void barras(PluginCall call) {
            boolean oscuro = Boolean.TRUE.equals(call.getBoolean("oscuro", true));
            int color;
            try { color = android.graphics.Color.parseColor(call.getString("color", "#14121f")); } catch (Exception e) { color = 0xFF14121F; }
            final int fondo = color;
            getActivity().runOnUiThread(() -> { MainActivity.barras(getActivity(), oscuro, fondo); call.resolve(); });
        }

        /** Abre los permisos de MokiFit dentro de Health Connect (Android 14+). Antes de 14 no existe: la web cae a la pantalla general. */
        @PluginMethod public void permisosHC(PluginCall call) {
            if (android.os.Build.VERSION.SDK_INT < 34) { call.reject("antes de Android 14"); return; }
            try {
                Intent i = new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS");
                i.putExtra(Intent.EXTRA_PACKAGE_NAME, getContext().getPackageName());
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e) { call.reject(e.getMessage()); }
        }

        /** Vibra con un patrón en ms: vibra, pausa, vibra… (respeta el modo silencio, como una notificación). */
        @PluginMethod public void vibrar(PluginCall call) {
            try {
                JSONArray a = call.getArray("patron");
                long[] t = new long[a.length() + 1]; // Android empieza por la pausa: 0
                for (int i = 0; i < a.length(); i++) t[i + 1] = Math.max(0, Math.min(1000, a.getLong(i)));
                android.os.Vibrator v = (android.os.Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
                v.vibrate(android.os.VibrationEffect.createWaveform(t, -1),
                    new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).build());
                call.resolve();
            } catch (Exception e) { call.reject(e.getMessage()); }
        }

        private android.speech.tts.TextToSpeech tts; private boolean ttsListo; private String ttsPend, ttsIdi;
        /** Lee un texto en voz alta durante el ejercicio (la vista web de Android no trae speechSynthesis). {texto, idioma} */
        @PluginMethod public void decir(PluginCall call) {
            ttsPend = call.getString("texto", ""); ttsIdi = call.getString("idioma", "es-US");
            if (tts == null) tts = new android.speech.tts.TextToSpeech(getContext(), e -> { ttsListo = e == android.speech.tts.TextToSpeech.SUCCESS; habla(); });
            else habla();
            call.resolve();
        }
        private void habla() {
            if (!ttsListo || tts == null || ttsPend == null) return;
            if (tts.setLanguage(Locale.forLanguageTag(ttsIdi)) < 0) tts.setLanguage(new Locale(ttsIdi.substring(0, 2)));
            tts.speak(ttsPend, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, "moki"); ttsPend = null;
        }
        @Override protected void handleOnDestroy() { if (tts != null) { tts.shutdown(); tts = null; } super.handleOnDestroy(); }

        /** Pantalla encendida mientras corre el cronómetro: {on} */
        @PluginMethod public void pantalla(PluginCall call) {
            boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
            getActivity().runOnUiThread(() -> { int f = android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON; if (on) getActivity().getWindow().addFlags(f); else getActivity().getWindow().clearFlags(f); });
            call.resolve();
        }

        /** Canales de los avisos de agua y movimiento, con 4 vibraciones aunque la app esté cerrada. Nombres ya traducidos. */
        @PluginMethod public void canales(PluginCall call) {
            canal(getContext(), "moki-agua", call.getString("agua", "MokiFit"));
            canal(getContext(), Mover.CANAL, call.getString("mover", "MokiFit"));
            call.resolve();
        }

        /** Alerta de movimiento: {on, min, desde, hasta, pausa, titulo, cuerpo, pedir}. Responde {ok}. El permiso solo se pide si el usuario tocó «Activar». */
        @PluginMethod public void mover(PluginCall call) {
            if (!Boolean.TRUE.equals(call.getBoolean("on", false))) { Mover.apagar(getContext()); moverOk(call, true); return; }
            if (Mover.permiso(getContext())) { moverOk(call, Mover.encender(getContext(), call.getData())); return; }
            if (Boolean.TRUE.equals(call.getBoolean("pedir", false)) && getPermissionState("pasos") != PermissionState.GRANTED) { requestPermissionForAlias("pasos", call, "moverPermiso"); return; }
            Mover.apagar(getContext());
            moverOk(call, false);
        }
        @PermissionCallback private void moverPermiso(PluginCall call) {
            moverOk(call, Mover.permiso(getContext()) && Mover.encender(getContext(), call.getData()));
        }
        private void moverOk(PluginCall call, boolean ok) { JSObject r = new JSObject(); r.put("ok", ok); call.resolve(r); }

        /** Ejercicio medido por el reloj: {op: ini|pau|seg|fin, a: caminar|trotar|cinta|bici|fuerza}. Responde {relojes}; los datos llegan con el evento «vivo». */
        @PluginMethod public void ejReloj(PluginCall call) {
            RelojPuente.ejercicio(getContext().getApplicationContext(), call.getString("op", ""), call.getString("a", "caminar"), n -> { JSObject r = new JSObject(); r.put("relojes", n); call.resolve(r); });
        }
        void avisarVivo(String j) { JSObject o = new JSObject(); o.put("j", j); notifyListeners("vivo", o); }

        void avisarAgua() { notifyListeners("agua", new JSObject()); }
        void avisarPasos(JSObject p) { notifyListeners("pasos", p); }
        void avisarMover() { notifyListeners("mover", new JSObject()); }
    }

    static void canal(Context c, String id, String nombre) {
        android.app.NotificationChannel k = new android.app.NotificationChannel(id, nombre, android.app.NotificationManager.IMPORTANCE_HIGH);
        k.enableVibration(true);
        k.setVibrationPattern(new long[] { 0, 400, 200, 400, 200, 400, 200, 400 }); // igual que VIB en la app
        ((android.app.NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).createNotificationChannel(k);
    }

    // ---------- Widgets ----------
    /** Dato en vivo del reloj: va directo a la pantalla del ejercicio. */
    static void vivo(String j) { Bridge b = puente == null ? null : puente.get(); if (b != null) b.avisarVivo(j); }

    public static class Calorias extends AppWidgetProvider {
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) m.updateAppWidget(id, calorias(c)); }
    }

    public static class Agua extends AppWidgetProvider {
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) m.updateAppWidget(id, agua(c)); }
        @Override public void onReceive(Context c, Intent i) {
            if (ACT_AGUA.equals(i.getAction())) { addWater(c, i.getIntExtra("ml", 250)); return; }
            super.onReceive(c, i);
        }
    }

    public static class Moki extends AppWidgetProvider {
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) m.updateAppWidget(id, moki(c)); }
    }

    // ---------- Dibujo ----------
    static RemoteViews calorias(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_calorias);
        JSONObject d = data(c);
        boolean hoy = esHoy(d);
        int goal = d.optInt("kcalGoal", 0), eaten = hoy ? d.optInt("kcal", 0) : 0;
        v.setOnClickPendingIntent(R.id.wg_root, abrir(c, "inicio", 1));
        v.setOnClickPendingIntent(R.id.wg_foto, abrir(c, "foto", 2));
        if (!d.optBoolean("onb")) {
            v.setTextViewText(R.id.wg_kcal, "—");
            v.setTextViewText(R.id.wg_kcal_lbl, c.getString(R.string.wg_abrir));
            v.setImageViewBitmap(R.id.wg_ring, ring(c, 0, false));
            return v;
        }
        JSONObject L = d.optJSONObject("t") != null ? d.optJSONObject("t") : new JSONObject();
        int left = goal - eaten;
        v.setTextViewText(R.id.wg_title, L.optString("hoy", "Hoy"));
        v.setTextViewText(R.id.wg_kcal, num(Math.abs(left), d));
        v.setTextViewText(R.id.wg_kcal_lbl, L.optString(left < 0 ? "over" : "left", "kcal"));
        v.setImageViewBitmap(R.id.wg_ring, ring(c, goal > 0 ? Math.min(1f, eaten / (float) goal) : 0, left < 0));
        v.setTextViewText(R.id.wg_foto_txt, L.optString("foto", "Foto"));
        macro(v, d, hoy, L, "p", R.id.wg_p_lbl, R.id.wg_p_val, R.id.wg_p_bar);
        macro(v, d, hoy, L, "c", R.id.wg_c_lbl, R.id.wg_c_val, R.id.wg_c_bar);
        macro(v, d, hoy, L, "f", R.id.wg_f_lbl, R.id.wg_f_val, R.id.wg_f_bar);
        return v;
    }

    static void macro(RemoteViews v, JSONObject d, boolean hoy, JSONObject L, String k, int lbl, int val, int bar) {
        int x = hoy ? d.optInt(k, 0) : 0, g = Math.max(1, d.optInt(k + "Goal", 1));
        v.setTextViewText(lbl, L.optString(k, k));
        v.setTextViewText(val, x + " / " + g + " g");
        v.setProgressBar(bar, g, Math.min(x, g), false);
    }

    static RemoteViews agua(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_agua);
        JSONObject d = data(c), L = d.optJSONObject("t") != null ? d.optJSONObject("t") : new JSONObject();
        int ml = (esHoy(d) ? d.optInt("water", 0) : 0) + pendHoy(c), goal = d.optInt("waterGoal", 2000);
        int a1 = d.optInt("w1", 250), a2 = d.optInt("w2", 500);
        v.setOnClickPendingIntent(R.id.wg_root, abrir(c, "inicio", 3));
        v.setOnClickPendingIntent(R.id.wg_w1, sumar(c, a1, 4));
        v.setOnClickPendingIntent(R.id.wg_w2, sumar(c, a2, 5));
        v.setTextViewText(R.id.wg_title, L.optString("agua", c.getString(R.string.wg_agua)));
        v.setTextViewText(R.id.wg_water, litros(ml, d) + " L");
        v.setTextViewText(R.id.wg_water_goal, L.optString("de", "de {0}").replace("{0}", litros(goal, d) + " L"));
        v.setTextViewText(R.id.wg_w1, "+" + a1 + " ml");
        v.setTextViewText(R.id.wg_w2, "+" + a2);
        v.setContentDescription(R.id.wg_w2, "+" + a2 + " ml");
        v.setProgressBar(R.id.wg_water_bar, Math.max(1, goal), Math.min(ml, goal), false);
        Bitmap b = png(c, ml >= goal ? "moki_ok.png" : "moki_sed.png");
        if (b == null && ml >= goal) b = png(c, "moki.png"); // recién actualizada, aún sin abrir
        if (b != null) v.setImageViewBitmap(R.id.wg_moki, b);
        return v;
    }

    static RemoteViews moki(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_moki);
        JSONObject d = data(c), L = d.optJSONObject("t") != null ? d.optJSONObject("t") : new JSONObject();
        v.setOnClickPendingIntent(R.id.wg_root, abrir(c, "progreso", 6));
        Bitmap b = png(c, "moki.png");
        if (b != null) v.setImageViewBitmap(R.id.wg_moki, b);
        if (!d.optBoolean("onb")) {
            v.setViewVisibility(R.id.wg_lvl, android.view.View.GONE);
            v.setTextViewText(R.id.wg_big, "MokiFit");
            v.setTextViewText(R.id.wg_foot, c.getString(R.string.wg_abrir));
            return v;
        }
        v.setViewVisibility(R.id.wg_lvl, android.view.View.VISIBLE);
        v.setTextViewText(R.id.wg_lvl, L.optString("lvl", ""));
        v.setTextViewText(R.id.wg_big, d.optString("big", ""));
        v.setTextViewText(R.id.wg_sub, d.optString("sub", ""));
        v.setTextViewText(R.id.wg_foot, d.optString("foot", ""));
        v.setProgressBar(R.id.wg_bar, 100, Math.max(0, Math.min(100, d.optInt("pct", 0))), false);
        return v;
    }

    /** Anillo de calorías: fondo lila y avance morado (rojo si se pasó). */
    static Bitmap ring(Context c, float f, boolean over) {
        float dp = c.getResources().getDisplayMetrics().density;
        int s = Math.round(112 * dp);
        float w = 11 * dp;
        Bitmap b = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(w);
        p.setStrokeCap(Paint.Cap.ROUND);
        RectF r = new RectF(w / 2, w / 2, s - w / 2, s - w / 2);
        p.setColor(0xFFECE7FD);
        cv.drawArc(r, 0, 360, false, p);
        if (f > 0) { p.setColor(over ? 0xFFE5484D : 0xFF5B3DF5); cv.drawArc(r, -90, 360 * f, false, p); }
        return b;
    }

    // ---------- Agua desde el widget ----------
    static void addWater(Context c, int ml) { addWater(c, ml, hoy(), null); }

    /** id: vaso del reloj (puede llegar repetido); null = widget. */
    static void addWater(Context c, int ml, String dia, String id) {
        synchronized (Widgets.class) {
            SharedPreferences p = prefs(c);
            try {
                String vistos = p.getString("vasos", "");
                if (id != null && vistos.contains(id)) return;
                JSONArray a = new JSONArray(p.getString("pend", "[]"));
                a.put(new JSONObject().put("d", dia).put("ml", ml));
                SharedPreferences.Editor e = p.edit().putString("pend", a.toString());
                if (id != null) { vistos = id + "," + vistos; e.putString("vasos", vistos.substring(0, Math.min(vistos.length(), 2000))); }
                e.commit();
            } catch (Exception ignored) {}
        }
        refreshAll(c);
        Bridge br = puente.get();
        if (br != null) br.avisarAgua(); // si la app está abierta la recoge al instante
    }

    static int pendHoy(Context c) {
        int t = 0;
        try {
            JSONArray a = new JSONArray(prefs(c).getString("pend", "[]"));
            for (int i = 0; i < a.length(); i++) if (hoy().equals(a.getJSONObject(i).optString("d"))) t += a.getJSONObject(i).optInt("ml");
        } catch (Exception ignored) {}
        return t;
    }

    // ---------- Pasos del reloj ----------
    static JSObject pasosGuardados(Context c) {
        try { return new JSObject(prefs(c).getString("pasos", "{}")); } catch (Exception e) { return new JSObject(); }
    }

    /** Guarda el dato si es más nuevo que el que hay y avisa a la app abierta. No llama a refreshAll: volvería a escribirle al reloj. */
    static void pasosReloj(Context c, String d, int n, long ts, String reloj) {
        JSObject r = new JSObject();
        r.put("d", d);
        r.put("n", n);
        r.put("ts", ts);
        r.put("h", reloj);
        synchronized (Widgets.class) {
            JSObject g = pasosGuardados(c);
            if (d.equals(g.optString("d")) && !reloj.equals(g.optString("h")) && n < g.optInt("n")) return; // dos relojes: cuenta el que más lleva hoy
            long antes = g.optLong("ts", 0);
            if (prefs(c).getBoolean("pasosNo", false) || (ts <= antes && antes <= System.currentTimeMillis() + 300_000)) return; // borró sus datos, o dato viejo (un «antes» futuro es un reloj que estaba adelantado)
            prefs(c).edit().putString("pasos", r.toString()).commit();
        }
        Bridge br = puente.get();
        if (br != null) br.avisarPasos(r);
    }

    // ---------- Utilidades ----------
    static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, Calorias.class))) m.updateAppWidget(id, calorias(c));
        for (int id : m.getAppWidgetIds(new ComponentName(c, Agua.class))) m.updateAppWidget(id, agua(c));
        for (int id : m.getAppWidgetIds(new ComponentName(c, Moki.class))) m.updateAppWidget(id, moki(c));
        RelojPuente.enviar(c); // la app del reloj muestra lo mismo que los widgets
    }

    static PendingIntent abrir(Context c, String ruta, int rc) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("mokifit://" + ruta), c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, rc, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent sumar(Context c, int ml, int rc) {
        Intent i = new Intent(c, Agua.class).setAction(ACT_AGUA).putExtra("ml", ml);
        return PendingIntent.getBroadcast(c, rc, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static JSONObject data(Context c) {
        try { return new JSONObject(prefs(c).getString("data", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static String hoy() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }

    // los datos de comida y agua son del día en que la app los mandó; pasada la medianoche arrancan en cero
    static boolean esHoy(JSONObject d) { return hoy().equals(d.optString("d")); }

    static String num(int v, JSONObject d) {
        String s = String.format(Locale.US, "%,d", v);
        return "en".equals(d.optString("lang")) ? s : s.replace(',', '.');
    }

    static String litros(int ml, JSONObject d) {
        String s = String.format(Locale.US, "%.2f", ml / 1000f).replaceAll("0+$", "").replaceAll("\\.$", "");
        return "en".equals(d.optString("lang")) ? s : s.replace('.', ',');
    }

    static void savePng(Context c, String name, String b64) throws Exception {
        if (b64 == null || b64.isEmpty()) return;
        byte[] bytes = Base64.decode(b64.substring(b64.indexOf(',') + 1), Base64.DEFAULT);
        try (FileOutputStream o = new FileOutputStream(new File(c.getFilesDir(), name))) { o.write(bytes); }
    }

    static Bitmap png(Context c, String name) {
        File f = new File(c.getFilesDir(), name);
        return f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
    }
}
