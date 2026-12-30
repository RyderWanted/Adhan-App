package io.github.ryderwanted.adhanapp;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.util.Locale;
import org.json.JSONException;

// The bridge between main.js and Android: each @PluginMethod can be called from JavaScript
@CapacitorPlugin(name = "FullAdhan")
public class AdhanPlugin extends Plugin {

    // FullAdhan.set({ alarms: [{ name, time, at }] })
    @PluginMethod
    public void set(PluginCall call) {
        try {
            AdhanAlarms.save(getContext(), call.getArray("alarms"));
            call.resolve();
        } catch (JSONException error) {
            call.reject("Could not set the alarms", error);
        }
    }

    // FullAdhan.test() rings in 10 seconds
    @PluginMethod
    public void test(PluginCall call) {
        AdhanAlarms.setOne(getContext(), AdhanAlarms.TEST, System.currentTimeMillis() + 10000, "Test", "now");
        call.resolve();
    }

    // FullAdhan.check() gives { allowed: true } if the phone lets us fill the lock screen
    @PluginMethod
    public void check(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", isAllowed());
        call.resolve(result);
    }

    // FullAdhan.openSettings() opens the page where people can allow it
    @PluginMethod
    public void openSettings(PluginCall call) {
        if (!isAllowed()) {
            getActivity().startActivity(new Intent(
                Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                Uri.parse("package:" + getContext().getPackageName())));
        }
        call.resolve();
    }

    // FullAdhan.getSound() gives { name, builtIn }. name is missing if no file was chosen
    @PluginMethod
    public void getSound(PluginCall call) {
        JSObject result = new JSObject();
        result.put("name", AdhanSound.name(getContext()));
        result.put("builtIn", AdhanSound.builtIn(getContext()) != 0);
        call.resolve(result);
    }

    // FullAdhan.pickSound() opens the phone's file list, showing only sounds
    @PluginMethod
    public void pickSound(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("audio/*");
        startActivityForResult(call, intent, "soundPicked");
    }

    // Runs when they come back from the file list
    @ActivityCallback
    private void soundPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve(); // they went back without choosing
            return;
        }
        // Copying can take a moment, so do it away from the screen's own thread
        new Thread(() -> {
            try {
                AdhanSound.save(getContext(), data.getData());
                call.resolve();
            } catch (IOException | RuntimeException error) {
                call.reject(error.getMessage(), error);
            }
        }).start();
    }

    // FullAdhan.resetSound() goes back to the app's own sound
    @PluginMethod
    public void resetSound(PluginCall call) {
        AdhanSound.reset(getContext());
        call.resolve();
    }

    // FullAdhan.getPhone() gives the phone's brand, like { brand: 'xiaomi' }
    @PluginMethod
    public void getPhone(PluginCall call) {
        JSObject result = new JSObject();
        result.put("brand", Build.BRAND.toLowerCase(Locale.ROOT));
        call.resolve(result);
    }

    // FullAdhan.openPage({ page }) opens this app's page in the phone's settings.
    // 'xiaomi' is the "Other permissions" page that only Xiaomi phones have.
    @PluginMethod
    public void openPage(PluginCall call) {
        String app = getContext().getPackageName();
        if ("xiaomi".equals(call.getString("page"))) {
            try {
                getActivity().startActivity(new Intent("miui.intent.action.APP_PERM_EDITOR")
                    .setClassName("com.miui.securitycenter",
                        "com.miui.permcenter.permissions.PermissionsEditorActivity")
                    .putExtra("extra_pkgname", app));
                call.resolve();
                return;
            } catch (ActivityNotFoundException | SecurityException error) {
                // This phone doesn't have that page, so open the normal one below
            }
        }
        getActivity().startActivity(new Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + app)));
        call.resolve();
    }

    // Phones before Android 14 always allow it
    private boolean isAllowed() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE
            || getContext().getSystemService(NotificationManager.class).canUseFullScreenIntent();
    }
}
