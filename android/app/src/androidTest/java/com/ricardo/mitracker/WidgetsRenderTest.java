package com.ricardo.mitracker;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.RemoteViews;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.io.FileOutputStream;

/** Dibuja los 3 widgets con datos de ejemplo (igual que el sistema: RemoteViews.apply) y guarda una captura de cada uno. */
@RunWith(AndroidJUnit4.class)
public class WidgetsRenderTest {
    @Test public void dibujar() throws Exception {
        Context c = InstrumentationRegistry.getInstrumentation().getTargetContext();
        String hoy = Widgets.hoy();
        Widgets.prefs(c).edit().putString("data", "{\"d\":\"" + hoy + "\",\"lang\":\"es\",\"onb\":true,\"kcal\":560,\"kcalGoal\":1800,"
            + "\"p\":48,\"pGoal\":110,\"c\":62,\"cGoal\":150,\"f\":21,\"fGoal\":55,\"water\":1000,\"waterGoal\":2000,\"pct\":62,"
            + "\"big\":\"−4,2 kg\",\"sub\":\"de 12 kg\",\"foot\":\"Faltan 1,3 kg para el nivel 4\","
            + "\"t\":{\"hoy\":\"Hoy\",\"left\":\"kcal restantes\",\"over\":\"kcal de más\",\"foto\":\"Foto de comida\",\"p\":\"Proteína\",\"c\":\"Carbohidratos\",\"f\":\"Grasas\",\"agua\":\"Agua de hoy\",\"de\":\"de {0}\",\"lvl\":\"Nivel 3\"}}")
            .putString("pend", "[{\"d\":\"" + hoy + "\",\"ml\":250}]").commit();
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            try {
                guardar(c, Widgets.calorias(c), 360, 180, "calorias");
                guardar(c, Widgets.agua(c), 170, 180, "agua");
                guardar(c, Widgets.moki(c), 170, 180, "moki");
                Widgets.prefs(c).edit().clear().commit();
                guardar(c, Widgets.calorias(c), 360, 180, "calorias-vacio");
                guardar(c, Widgets.moki(c), 170, 180, "moki-vacio");
            } catch (Exception e) { throw new RuntimeException(e); }
        });
    }

    static void guardar(Context c, RemoteViews rv, int wdp, int hdp, String nombre) throws Exception {
        float d = c.getResources().getDisplayMetrics().density;
        int w = Math.round(wdp * d), h = Math.round(hdp * d);
        FrameLayout parent = new FrameLayout(c);
        View v = rv.apply(c, parent);
        v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, w, h);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        cv.drawColor(0xFF1E1A33);
        v.draw(cv);
        File f = new File(c.getExternalFilesDir(null), "wg-" + nombre + ".png");
        try (FileOutputStream o = new FileOutputStream(f)) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
    }
}
