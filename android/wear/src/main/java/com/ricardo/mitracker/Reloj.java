package com.ricardo.mitracker;

import android.app.Activity;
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

/** Pantalla de la app en el reloj: Moki, calorías que quedan, agua de hoy y botón para sumar un vaso. */
public class Reloj extends Activity implements SharedPreferences.OnSharedPreferenceChangeListener {
    static final int MORADO = 0xFF5B3DF5, LILA = 0xFFCFC6FF, NARANJA = 0xFFFF8A3D;
    ImageView moki;
    TextView kcal, etiqueta, agua;
    Button vaso;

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
        col.setPadding(pad, pad / 2, pad, pad);
        moki = new ImageView(this);
        col.addView(moki, new LinearLayout.LayoutParams(dp(64), dp(64)));
        kcal = texto(34, Color.WHITE, true);
        etiqueta = texto(13, LILA, false);
        agua = texto(15, Color.WHITE, true);
        agua.setPadding(0, dp(8), 0, dp(6));
        col.addView(kcal); col.addView(etiqueta); col.addView(agua);
        vaso = new Button(this);
        vaso.setAllCaps(false);
        vaso.setTextColor(Color.WHITE);
        vaso.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable fondo = new GradientDrawable();
        fondo.setColor(MORADO);
        fondo.setCornerRadius(dp(24));
        vaso.setBackground(fondo);
        vaso.setOnClickListener(v -> Estado.sumarAgua(this, false));
        col.addView(vaso, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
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
        pintar();
    }

    @Override protected void onPause() {
        if (moki != null) Estado.prefs(this).unregisterOnSharedPreferenceChangeListener(this);
        super.onPause();
    }

    @Override public void onSharedPreferenceChanged(SharedPreferences p, String k) { runOnUiThread(this::pintar); }

    void pintar() {
        JSONObject d = Estado.data(this);
        moki.setImageBitmap(Estado.moki(this));
        if (!Estado.listo(d)) {
            kcal.setText("MokiFit");
            kcal.setTextColor(NARANJA);
            etiqueta.setText(R.string.abrir);
            agua.setText("");
            vaso.setVisibility(Button.GONE);
            return;
        }
        int q = Estado.quedan(d), ml = Estado.agua(this, d);
        kcal.setTextColor(Color.WHITE);
        kcal.setText(Estado.num(Math.abs(q), d));
        etiqueta.setText(Estado.etiquetaKcal(this, d));
        agua.setText(Estado.t(this, d, "agua", R.string.agua) + "  " + Estado.litros(ml, d) + " / " + Estado.litros(Estado.metaAgua(d), d) + " L");
        vaso.setVisibility(Button.VISIBLE);
        vaso.setText("+" + Estado.vaso(d) + " ml");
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
