package io.github.ryderwanted.adhanapp;

import android.content.Context;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.view.Surface;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Reads the phone's own compass, for the Qibla screen (compass.js)
@CapacitorPlugin(name = "Compass")
public class CompassPlugin extends Plugin implements SensorEventListener {

    private SensorManager sensors;
    private boolean on = false; // true while the Qibla screen is open
    private float declination = 0; // how far magnetic north is from true north, in degrees
    private double expected = 0; // how strong the Earth's magnetic field should be here
    private double strength = 0; // how strong it is now
    private int accuracy = -1; // 0 is unreliable, 3 is good, -1 is not known yet
    private long lastSent = 0;

    @Override
    public void load() {
        sensors = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
    }

    // Compass.start({ latitude, longitude }) begins sending "heading" events
    @PluginMethod
    public void start(PluginCall call) {
        if (sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD) == null || findTurnSensor() == null) {
            call.reject("This phone has no compass", "NO_COMPASS");
            return;
        }
        GeomagneticField field = new GeomagneticField(
            call.getDouble("latitude", 0.0).floatValue(),
            call.getDouble("longitude", 0.0).floatValue(),
            0, System.currentTimeMillis());
        declination = field.getDeclination();
        expected = field.getFieldStrength() / 1000; // to microtesla, like the sensor
        on = true;
        listen();
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        on = false;
        sensors.unregisterListener(this);
        call.resolve();
    }

    // Leaving the app turns the sensors off, to save battery
    @Override
    protected void handleOnPause() {
        sensors.unregisterListener(this);
    }

    @Override
    protected void handleOnResume() {
        if (on) listen();
    }

    private Sensor findTurnSensor() {
        Sensor best = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        return best != null ? best : sensors.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
    }

    private void listen() {
        sensors.unregisterListener(this); // so it never listens twice
        accuracy = -1;
        sensors.registerListener(this, findTurnSensor(), SensorManager.SENSOR_DELAY_UI);
        sensors.registerListener(this, sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD), SensorManager.SENSOR_DELAY_UI);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int value) {
        if (sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) accuracy = value;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
            float[] v = event.values;
            strength = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
            accuracy = event.accuracy;
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastSent < 50) return; // 20 times a second is enough
        lastSent = now;

        float[] matrix = new float[9];
        SensorManager.getRotationMatrixFromVector(matrix, event.values);
        JSObject data = new JSObject();
        data.put("heading", (heading(matrix, screenTurn()) + declination + 360) % 360);
        data.put("accuracy", accuracy);
        // A magnet or metal nearby makes the field much stronger or weaker than the Earth's
        data.put("disturbed", strength > 0 && Math.abs(strength - expected) > expected * 0.4);
        notifyListeners("heading", data);
    }

    private int screenTurn() {
        return getActivity().getWindowManager().getDefaultDisplay().getRotation();
    }

    // Degrees from magnetic north. It adds the direction of the top of the screen and the
    // direction the back of the phone faces, so it works both flat and held up.
    static double heading(float[] m, int turn) {
        double east, north;
        switch (turn) {
            case Surface.ROTATION_90: east = m[0]; north = m[3]; break;
            case Surface.ROTATION_180: east = -m[1]; north = -m[4]; break;
            case Surface.ROTATION_270: east = -m[0]; north = -m[3]; break;
            default: east = m[1]; north = m[4];
        }
        return (Math.toDegrees(Math.atan2(east - m[2], north - m[5])) + 360) % 360;
    }
}
