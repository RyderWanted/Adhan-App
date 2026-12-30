package io.github.ryderwanted.adhanapp;

import android.content.Context;
import android.database.Cursor;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

// Keeps the app's own copy of the chosen adhan, so it still plays
// if the original file is moved or deleted
class AdhanSound {

    static File file(Context context) {
        return new File(context.getNoBackupFilesDir(), "chosen-adhan");
    }

    // The number Android gives res/raw/adhan.mp3, or 0 if the app was built without it
    static int builtIn(Context context) {
        return context.getResources().getIdentifier("adhan", "raw", context.getPackageName());
    }

    // The chosen file's name, or null if nothing was chosen
    static String name(Context context) {
        if (!file(context).exists()) return null;
        return context.getSharedPreferences("adhan", Context.MODE_PRIVATE)
            .getString("sound-name", "Your own file");
    }

    static void save(Context context, Uri uri) throws IOException {
        // Copy to a new file first, so a bad file never replaces a good one
        File copy = new File(context.getNoBackupFilesDir(), "new-adhan");
        try {
            try (InputStream in = context.getContentResolver().openInputStream(uri);
                 OutputStream out = new FileOutputStream(copy)) {
                if (in == null) throw new IOException("Could not open the file");
                byte[] part = new byte[8192];
                int size;
                while ((size = in.read(part)) != -1) out.write(part, 0, size);
            }
            if (!isAudio(copy)) throw new IOException("That file isn't a sound this phone can play");
            if (!copy.renameTo(file(context))) throw new IOException("Could not save the file");
        } finally {
            copy.delete(); // does nothing if it was renamed
        }
        context.getSharedPreferences("adhan", Context.MODE_PRIVATE)
            .edit().putString("sound-name", readName(context, uri)).apply();
    }

    static void reset(Context context) {
        file(context).delete();
    }

    private static boolean isAudio(File file) throws IOException {
        MediaMetadataRetriever info = new MediaMetadataRetriever();
        try {
            info.setDataSource(file.getPath());
            return info.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) != null;
        } catch (RuntimeException error) {
            return false; // the phone couldn't read it at all
        } finally {
            info.release();
        }
    }

    private static String readName(Context context, Uri uri) {
        String[] columns = { OpenableColumns.DISPLAY_NAME };
        try (Cursor row = context.getContentResolver().query(uri, columns, null, null, null)) {
            if (row != null && row.moveToFirst() && row.getString(0) != null) return row.getString(0);
        }
        return "Your own file";
    }
}
