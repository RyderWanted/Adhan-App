package io.github.ryderwanted.adhanapp;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

// Saves a backup file where the person chooses (backup.js)
@CapacitorPlugin(name = "Backup")
public class BackupPlugin extends Plugin {

    // Backup.save({ name, text }) opens the phone's "save file" screen.
    // It gives { saved: false } if they went back without saving.
    @PluginMethod
    public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        try {
            startActivityForResult(call, intent, "placeChosen");
        } catch (ActivityNotFoundException error) {
            call.reject("This phone has no app for saving files", error);
        }
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        boolean chosen = result.getResultCode() == Activity.RESULT_OK && data != null && data.getData() != null;
        JSObject answer = new JSObject();
        answer.put("saved", chosen);
        if (!chosen) {
            call.resolve(answer);
            return;
        }
        // Saving can take a moment, so do it away from the screen's own thread
        new Thread(() -> {
            try {
                write(data.getData(), call.getString("text", ""));
                call.resolve(answer);
            } catch (IOException | RuntimeException error) {
                call.reject("Couldn't save the file", error);
            }
        }).start();
    }

    private void write(Uri place, String text) throws IOException {
        // "wt" empties an older file with the same name first
        try (OutputStream file = getContext().getContentResolver().openOutputStream(place, "wt")) {
            if (file == null) throw new IOException("No file");
            file.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }
}
