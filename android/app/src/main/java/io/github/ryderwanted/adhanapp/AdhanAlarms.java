package io.github.ryderwanted.adhanapp;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Sets the phone's alarms, and remembers them so they can be set again after a restart
class AdhanAlarms {

    static final int MAX = 35; // 7 days of 5 prayers
    static final int TEST = 999;

    // Replaces all the old alarms with this list
    static void save(Context context, JSONArray list) throws JSONException {
        context.getSharedPreferences("adhan", Context.MODE_PRIVATE)
            .edit().putString("alarms", list.toString()).apply();

        AlarmManager manager = context.getSystemService(AlarmManager.class);
        for (int id = 1; id <= MAX; id++) {
            manager.cancel(makeIntent(context, id, "", ""));
        }
        for (int i = 0; i < list.length() && i < MAX; i++) {
            JSONObject alarm = list.getJSONObject(i);
            setOne(context, i + 1, alarm.getLong("at"), alarm.getString("name"), alarm.getString("time"));
        }
    }

    // Phones forget their alarms when they restart, so set the saved ones again
    static void restore(Context context) throws JSONException {
        String saved = context.getSharedPreferences("adhan", Context.MODE_PRIVATE)
            .getString("alarms", "[]");
        save(context, new JSONArray(saved));
    }

    static void setOne(Context context, int id, long at, String name, String time) {
        if (at <= System.currentTimeMillis()) return; // already passed

        // Tapping the alarm icon in the phone's status area opens the app
        PendingIntent openApp = PendingIntent.getActivity(
            context, 0, new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);

        context.getSystemService(AlarmManager.class).setAlarmClock(
            new AlarmManager.AlarmClockInfo(at, openApp), makeIntent(context, id, name, time));
    }

    // What the phone should do when the alarm goes off: wake up AdhanReceiver
    private static PendingIntent makeIntent(Context context, int id, String name, String time) {
        Intent intent = new Intent(context, AdhanReceiver.class)
            .setAction(AdhanReceiver.RING)
            .putExtra("name", name)
            .putExtra("time", time);
        return PendingIntent.getBroadcast(
            context, id, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
