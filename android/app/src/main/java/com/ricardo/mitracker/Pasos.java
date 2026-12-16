package com.ricardo.mitracker;

import android.Manifest;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Pasos en vivo con la app abierta (contador de pasos del teléfono). No guarda ni envía nada:
 * solo avisa a la pantalla con «paso» {pasos: acumulados desde iniciar()}.
 */
@CapacitorPlugin(name = "MokiPasos", permissions = @Permission(alias = "actividad", strings = { Manifest.permission.ACTIVITY_RECOGNITION }))
public class Pasos extends Plugin implements SensorEventListener {

    private float ini = -1; // el sensor cuenta desde que se encendió el teléfono: la primera lectura es el cero

    private SensorManager sm() {
        return (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
    }

    private Sensor sensor() {
        SensorManager m = sm();
        return m == null ? null : m.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
    }

    @PluginMethod
    public void disponible(PluginCall call) {
        call.resolve(new JSObject().put("hay", sensor() != null));
    }

    @PluginMethod
    public void iniciar(PluginCall call) {
        // Antes de Android 10 (API 29) el sensor no pide permiso
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && getPermissionState("actividad") != PermissionState.GRANTED) {
            if (Boolean.TRUE.equals(call.getBoolean("pide", false))) requestPermissionForAlias("actividad", call, "permiso");
            else call.reject("Sin permiso de actividad física", "PERMISO"); // al volver a la app nunca se abre la ventana sola
        } else arrancar(call);
    }

    @PermissionCallback
    private void permiso(PluginCall call) {
        if (getPermissionState("actividad") == PermissionState.GRANTED) arrancar(call);
        else call.reject("Sin permiso de actividad física", "PERMISO");
    }

    private void arrancar(PluginCall call) {
        soltar();
        Sensor s = sensor();
        if (s != null && sm().registerListener(this, s, SensorManager.SENSOR_DELAY_UI, 0)) call.resolve();
        else call.reject("Sin sensor de pasos", "SENSOR");
    }

    @PluginMethod
    public void parar(PluginCall call) {
        soltar();
        call.resolve();
    }

    private void soltar() {
        SensorManager m = sm();
        if (m != null) m.unregisterListener(this);
        ini = -1;
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (ini < 0) ini = e.values[0];
        notifyListeners("paso", new JSObject().put("pasos", Math.round(e.values[0] - ini)));
    }

    @Override
    public void onAccuracyChanged(Sensor s, int a) {}

    @Override
    protected void handleOnPause() {
        soltar();
    }

    @Override
    protected void handleOnDestroy() {
        soltar();
    }
}
