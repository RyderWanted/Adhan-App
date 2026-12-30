package io.github.ryderwanted.adhanapp;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import org.json.JSONException;

// The phone wakes this up at each adhan, after a restart, and after an app update
public class AdhanReceiver extends BroadcastReceiver {

    static final String RING = "io.github.ryderwanted.adhanapp.RING";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (RING.equals(intent.getAction())) {
            Intent service = new Intent(context, AdhanService.class).putExtras(intent);
            context.startForegroundService(service);
            return;
        }
        try {
            AdhanAlarms.restore(context);
        } catch (JSONException error) {
            Log.e("Adhan", "Could not set the alarms again", error);
        }
    }
}
