package com.ricardo.mitracker;

import android.animation.ObjectAnimator;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.health.services.client.data.ExerciseInfo;
import androidx.health.services.client.data.ExerciseTrackedStatus;

import com.google.common.util.concurrent.ListenableFuture;

import java.util.Locale;

/** Pantalla del ejercicio en el reloj: Moki en movimiento, pulso, calorías y tiempo. La abre el teléfono al empezar. */
public class Medir extends Activity {
    private String actividad = "caminar";
    private boolean otra, negado, porQue; // otra app midiendo · dijo que no al permiso · se abrió desde los ajustes de permisos
    private TextView pulso, linea, texto;
    private Button boton;
    private ObjectAnimator baile;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        int pad = Math.round(getResources().getDisplayMetrics().widthPixels * 0.12f);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(pad, pad / 2, pad, pad * 3 / 2); // abajo, más: la última línea no toca el borde redondo
        ImageView moki = new ImageView(this);
        moki.setImageBitmap(Estado.moki(this));
        moki.setContentDescription("Moki");
        col.addView(moki, new LinearLayout.LayoutParams(dp(60), dp(60)));
        baile = ObjectAnimator.ofFloat(moki, View.ROTATION, -7f, 7f); // Moki siempre en movimiento; quieto solo en pausa
        baile.setDuration(420); baile.setRepeatCount(ObjectAnimator.INFINITE); baile.setRepeatMode(ObjectAnimator.REVERSE);
        pulso = letra(col, 34, Color.WHITE, true);
        linea = letra(col, 16, Color.WHITE, true);
        texto = letra(col, 13, Reloj.LILA, false);
        texto.setPadding(0, dp(4), 0, dp(8));
        boton = new Button(this);
        boton.setAllCaps(false); boton.setTextColor(Color.WHITE); boton.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable f = new GradientDrawable(); f.setColor(Reloj.MORADO); f.setCornerRadius(dp(24)); boton.setBackground(f);
        boton.setOnClickListener(v -> { if (Ejercicio.yo != null) Ejercicio.orden("fin"); else if (otra) arrancar(); else if (permisos()) mirar(); else pedir(); });
        col.addView(boton, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.BLACK); sv.addView(col);
        setContentView(sv);
        if (b == null) entrar(getIntent());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); entrar(i); }

    /** Viene del teléfono (mokifit://medir): con el permiso ya dado, mide sin tocar nada. */
    private void entrar(Intent i) {
        porQue = i != null && "android.intent.action.VIEW_PERMISSION_USAGE".equals(i.getAction());
        Uri u = i == null ? null : i.getData();
        if (u == null) return;
        String a = u.getQueryParameter("a");
        if (a != null) actividad = a;
        otra = false; negado = false; Ejercicio.terminado = false; Ejercicio.error = 0;
        if (Ejercicio.yo == null && permisos()) mirar();
    }

    /** Alcanza con uno: sin pulso quedan las calorías, y al revés. */
    private boolean permisos() { return Ejercicio.tiene(this, Ejercicio.permisoPulso()) || Ejercicio.tiene(this, Pasos.PERMISO); }

    private void pedir() {
        requestPermissions(Build.VERSION.SDK_INT >= 33 ? new String[]{Ejercicio.permisoPulso(), Pasos.PERMISO, android.Manifest.permission.POST_NOTIFICATIONS} : new String[]{Ejercicio.permisoPulso(), Pasos.PERMISO}, 2);
    }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
        if (p.length == 0) return; // se cerró el cuadro sin responder
        negado = !permisos();
        if (!negado) mirar(); else pintar();
    }

    /** Solo puede haber un ejercicio en todo el reloj: si otra app está midiendo, se avisa antes de detenerla. */
    private void mirar() {
        ListenableFuture<ExerciseInfo> f = Ejercicio.cliente(this).getCurrentExerciseInfoAsync();
        f.addListener(() -> {
            try { otra = f.get().getExerciseTrackedStatus() == ExerciseTrackedStatus.OTHER_APP_IN_PROGRESS; } catch (Exception e) { otra = false; }
            if (isFinishing()) return;
            if (otra) pintar(); else arrancar();
        }, this::runOnUiThread);
    }

    private void arrancar() {
        otra = false;
        try { startForegroundService(new Intent(this, Ejercicio.class).putExtra("a", actividad)); } catch (Exception e) { Ejercicio.error = R.string.ej_no; }
        pintar();
    }

    @Override protected void onResume() { super.onResume(); Ejercicio.pintar = this::pintar; pintar(); }
    @Override protected void onPause() { Ejercicio.pintar = null; baile.cancel(); super.onPause(); }

    private void pintar() {
        boolean mide = Ejercicio.yo != null, pausa = mide && Ejercicio.pausa;
        if (pausa) baile.cancel(); else if (!baile.isStarted()) baile.start();
        int s = Ejercicio.segundos(), e = Ejercicio.error;
        boolean datos = mide || Ejercicio.terminado;
        pulso.setVisibility(datos ? View.VISIBLE : View.GONE); linea.setVisibility(datos ? View.VISIBLE : View.GONE);
        pulso.setText(mide && Ejercicio.pulso > 0 ? "♥ " + Ejercicio.pulso : "♥ —");
        Reloj.cabe(pulso, 34);
        linea.setText(String.format(Locale.US, "%d:%02d", s / 60, s % 60) + (Ejercicio.kcal >= 0 ? "  ·  " + Ejercicio.kcal + " kcal" : ""));
        Reloj.cabe(linea, 16);
        texto.setText(mide ? (pausa ? R.string.ej_pausa : Ejercicio.pulso > 0 ? R.string.ej_midiendo : R.string.ej_busca)
            : porQue ? R.string.ej_aviso : otra ? R.string.ej_otra : e != 0 ? e : Ejercicio.terminado ? R.string.ej_listo : negado ? R.string.ej_permiso : permisos() ? R.string.ej_titulo : R.string.ej_aviso);
        boton.setVisibility(porQue && !mide || Ejercicio.terminado && !mide ? View.GONE : View.VISIBLE);
        boton.setText(mide ? R.string.ej_parar : R.string.ej_medir);
    }

    private TextView letra(LinearLayout col, float sp, int color, boolean negrita) {
        TextView t = new TextView(this);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); t.setTextColor(color); t.setGravity(Gravity.CENTER);
        if (negrita) t.setTypeface(Typeface.DEFAULT_BOLD);
        col.addView(t);
        return t;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
