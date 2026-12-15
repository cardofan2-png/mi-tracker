package com.ricardo.mitracker;

import android.app.Activity;
import android.content.res.Configuration;
import android.webkit.WebSettings;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // Tema de la app (lo manda la web con MokiWidgets.barras); arranca en oscuro, el predeterminado de MokiFit
    static boolean oscuro = true;
    static int fondo = 0xFF14121F;

    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(Widgets.Bridge.class); // puente con los widgets de la pantalla de inicio
        registerPlugin(Pasos.class); // pasos en vivo con la app abierta
        super.onCreate(savedInstanceState);
    }

    // Con letra grande en Android la app se desbordaba: se respeta hasta 115 % para que siga cabiendo en pantalla.
    @Override
    public void onResume() {
        super.onResume();
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebSettings ws = getBridge().getWebView().getSettings();
        if (ws.getTextZoom() > 115) ws.setTextZoom(115);
    }

    // Al girar, plegar o cambiar de tamaño, SystemBars de Capacitor vuelve a poner los colores del sistema: se reponen los de la app.
    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        barras(this, oscuro, fondo);
    }

    /**
     * Borde a borde (Android 15+): íconos de hora/batería y de la barra de gestos legibles sobre el tema de la app,
     * y el mismo color detrás de las barras cuando el WebView es viejo (< 140) y Capacitor deja una franja arriba y abajo.
     */
    static void barras(Activity a, boolean osc, int color) {
        oscuro = osc;
        fondo = color;
        if (a == null || a.getWindow() == null) return;
        a.getWindow().getDecorView().setBackgroundColor(color);
        WindowInsetsControllerCompat w = WindowCompat.getInsetsController(a.getWindow(), a.getWindow().getDecorView());
        w.setAppearanceLightStatusBars(!osc);
        w.setAppearanceLightNavigationBars(!osc);
    }
}
