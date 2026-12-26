package com.ricardo.mitracker;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONObject;

/** Pantalla de la app en el reloj: Moki, calorías que quedan, agua y pasos de hoy, y botón para sumar un vaso. */
public class Reloj extends Activity implements SharedPreferences.OnSharedPreferenceChangeListener {
    static final int MORADO = 0xFF5B3DF5, LILA = 0xFFCFC6FF, NARANJA = 0xFFFF8A3D;
    ImageView moki;
    TextView kcal, etiqueta, agua, pasos, ajustes;
    Button vaso, verPasos;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (!getPackageManager().hasSystemFeature(PackageManager.FEATURE_WATCH)) { // se instaló en un teléfono por error
            TextView t = texto(20, Color.WHITE, true);
            t.setPadding(dp(24), dp(48), dp(24), dp(24));
            t.setText(R.string.solo_reloj);
            t.setBackgroundColor(Color.BLACK);
            setContentView(t);
            return;
        }
        int pad = Math.round(getResources().getDisplayMetrics().widthPixels * 0.12f); // margen para pantallas redondas
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(pad, pad / 2, pad, pad * 3 / 2); // abajo, más: la última línea no toca el borde redondo
        moki = new ImageView(this);
        col.addView(moki, new LinearLayout.LayoutParams(dp(64), dp(64)));
        kcal = texto(34, Color.WHITE, true);
        etiqueta = texto(13, LILA, false);
        agua = texto(15, Color.WHITE, true);
        agua.setPadding(0, dp(8), 0, dp(6));
        col.addView(kcal); col.addView(etiqueta); col.addView(agua);
        pasos = texto(15, Color.WHITE, true);
        pasos.setPadding(0, 0, 0, dp(6));
        col.addView(pasos);
        vaso = boton(col);
        vaso.setOnClickListener(v -> Estado.sumarAgua(this, false));
        verPasos = boton(col);
        verPasos.setText(R.string.ver_pasos);
        // Google Play exige decir, justo antes del permiso, que se leen con la app cerrada y a dónde van
        verPasos.setOnClickListener(v -> new AlertDialog.Builder(this).setMessage(R.string.pasos_aviso)
                .setPositiveButton(R.string.aceptar, (x, q) -> requestPermissions(new String[]{Pasos.PERMISO}, 1))
                .setNegativeButton(R.string.ahora_no, null).show());
        ajustes = texto(13, LILA, false);
        ajustes.setText(R.string.pasos_ajustes);
        col.addView(ajustes);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.BLACK);
        sv.addView(col);
        setContentView(sv);
    }

    @Override protected void onResume() {
        super.onResume();
        if (moki == null) return; // pantalla de "solo reloj"
        Estado.prefs(this).registerOnSharedPreferenceChangeListener(this);
        Estado.enviarPendiente(this);
        if (Pasos.permiso(this)) Pasos.enPantalla(this); // también al volver del cuadro del permiso
        pintar();
    }

    @Override public void onRequestPermissionsResult(int codigo, String[] permisos, int[] r) {
        // dijo que no una vez: si luego Android ya no deja preguntar, queda activarlo en Ajustes
        if (shouldShowRequestPermissionRationale(Pasos.PERMISO)) Estado.prefs(this).edit().putBoolean("pasosNego", true).apply();
        pintar();
    }

    @Override protected void onPause() {
        if (moki != null) {
            Estado.prefs(this).unregisterOnSharedPreferenceChangeListener(this);
            Pasos.fueraDePantalla(this);
        }
        super.onPause();
    }

    @Override public void onSharedPreferenceChanged(SharedPreferences p, String k) {
        if (!"pasosTs".equals(k) && !"pasosReg".equals(k) && !"pasosFlush".equals(k)) runOnUiThread(this::pintar); // las horas internas no se ven
    }

    void pintar() {
        JSONObject d = Estado.data(this);
        moki.setImageBitmap(Estado.moki(this));
        String p = Pasos.linea(this, d); // los mide el reloj: se ven aunque el teléfono no haya mandado nada
        pasos.setText(p);
        pasos.setVisibility(p == null ? TextView.GONE : TextView.VISIBLE);
        boolean falta = !Pasos.permiso(this);
        boolean enAjustes = Estado.prefs(this).getBoolean("pasosNego", false) && !shouldShowRequestPermissionRationale(Pasos.PERMISO);
        verPasos.setVisibility(falta && !enAjustes ? Button.VISIBLE : Button.GONE);
        ajustes.setVisibility(falta && enAjustes ? TextView.VISIBLE : TextView.GONE);
        if (!Estado.listo(d)) {
            kcal.setText("MokiFit");
            cabe(kcal, 34);
            kcal.setTextColor(NARANJA);
            etiqueta.setText(R.string.abrir);
            agua.setText("");
            vaso.setVisibility(Button.GONE);
            return;
        }
        int q = Estado.quedan(d), ml = Estado.agua(this, d);
        kcal.setTextColor(Color.WHITE);
        kcal.setText(Estado.num(Math.abs(q), d));
        cabe(kcal, 34);
        etiqueta.setText(Estado.etiquetaKcal(this, d));
        agua.setText(Estado.t(this, d, "agua", R.string.agua) + "  " + Estado.litros(ml, d) + " / " + Estado.litros(Estado.metaAgua(d), d) + " L");
        cabe(agua, 15);
        vaso.setVisibility(Button.VISIBLE);
        vaso.setText("+" + Estado.vaso(d) + " ml");
    }

    /** Con letra grande en relojes pequeños, encoge lo justo para que quede en una línea. */
    static void cabe(TextView t, float sp) {
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        float hay = t.getResources().getDisplayMetrics().widthPixels * 0.75f, pide = t.getPaint().measureText(t.getText().toString());
        if (pide > hay) t.setTextSize(TypedValue.COMPLEX_UNIT_PX, t.getTextSize() * hay / pide);
    }

    Button boton(LinearLayout col) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable fondo = new GradientDrawable();
        fondo.setColor(MORADO);
        fondo.setCornerRadius(dp(24));
        b.setBackground(fondo);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(8);
        col.addView(b, lp);
        return b;
    }

    TextView texto(float sp, int color, boolean negrita) {
        TextView t = new TextView(this);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (negrita) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
