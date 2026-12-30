package io.github.ryderwanted.adhanapp;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.media.VolumeProvider;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import java.io.File;
import java.io.IOException;

// Plays the adhan and shows its notification. It keeps going while the phone is locked.
public class AdhanService extends Service {

    static final String STOP = "io.github.ryderwanted.adhanapp.STOP";
    private static final String CHANNEL = "adhan-screen";

    static boolean playing = false;
    static Runnable onStop = null; // AdhanActivity uses this to close itself

    private final Handler timer = new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private MediaSession session;
    private AudioFocusRequest focus;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (STOP.equals(intent.getAction())) {
            stopSelf(); // this runs onDestroy, at the bottom
            return START_NOT_STICKY;
        }
        playing = true;
        startForeground(1000, makeNotification(intent));
        listenForVolumeDown();
        play();
        return START_NOT_STICKY;
    }

    private Notification makeNotification(Intent intent) {
        // The adhan is played below, so the notification itself has no sound
        NotificationChannel channel = new NotificationChannel(
            CHANNEL, "Full-screen adhan", NotificationManager.IMPORTANCE_HIGH);
        channel.setSound(null, null);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open = PendingIntent.getActivity(this, 1,
            new Intent(this, AdhanActivity.class).putExtras(intent), flags);
        PendingIntent stop = PendingIntent.getService(this, 2,
            new Intent(this, AdhanService.class).setAction(STOP), flags);

        return new Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Time for " + intent.getStringExtra("name"))
            .setContentText("Adhan at " + intent.getStringExtra("time"))
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(open)
            .setFullScreenIntent(open, true) // opens AdhanActivity by itself when the phone is locked
            .setDeleteIntent(stop) // swiping it away
            .addAction(new Notification.Action.Builder(null, "Dismiss", stop).build())
            .build();
    }

    // The file chosen in Settings, then res/raw/adhan.mp3, then the phone's alarm sound
    private Uri findSound() {
        File chosen = AdhanSound.file(this);
        if (chosen.exists()) return Uri.fromFile(chosen);

        int builtIn = AdhanSound.builtIn(this);
        if (builtIn != 0) return Uri.parse("android.resource://" + getPackageName() + "/" + builtIn);

        // Some alarm sounds repeat forever, so stop this one after a minute
        timer.postDelayed(this::stopSelf, 60000);
        return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
    }

    private void play() {
        if (player != null) player.release(); // an earlier adhan is still playing
        timer.removeCallbacksAndMessages(null);

        AudioAttributes alarm = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build();
        AudioManager audio = getSystemService(AudioManager.class);

        // Pause music from other apps, and stop the adhan if a call comes in
        if (focus == null) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(alarm)
                .setOnAudioFocusChangeListener((change) -> {
                    if (change == AudioManager.AUDIOFOCUS_LOSS
                        || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) stopSelf();
                })
                .build();
        }
        audio.requestAudioFocus(focus);

        player = new MediaPlayer();
        player.setAudioAttributes(alarm);
        player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); // don't fall asleep halfway
        player.setOnCompletionListener((done) -> stopSelf());
        player.setOnErrorListener((broken, what, extra) -> {
            stopSelf();
            return true;
        });

        // Do Not Disturb often puts the phone on silent too, so play the adhan anyway while it's on
        boolean dnd = getSystemService(NotificationManager.class).getCurrentInterruptionFilter()
            != NotificationManager.INTERRUPTION_FILTER_ALL;
        boolean silent = audio.getRingerMode() != AudioManager.RINGER_MODE_NORMAL;
        boolean inCall = audio.getMode() != AudioManager.MODE_NORMAL;

        // On silent without Do Not Disturb, or during a call, show the screen without the sound
        float volume = inCall || (silent && !dnd) ? 0 : 1;
        player.setVolume(volume, volume);

        try {
            player.setDataSource(this, findSound());
            player.prepare();
            player.start();
        } catch (IOException error) {
            Log.e("Adhan", "Could not play the adhan", error);
            stopSelf();
        }
    }

    // Volume down also works while another app is open, or after the screen turns off
    private void listenForVolumeDown() {
        if (session != null) return;
        session = new MediaSession(this, "Adhan");
        session.setPlaybackState(new PlaybackState.Builder()
            .setState(PlaybackState.STATE_PLAYING, 0, 1).build());
        session.setPlaybackToRemote(new VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE, 1, 1) {
            @Override
            public void onAdjustVolume(int direction) {
                if (direction < 0) stopSelf();
            }
        });
        session.setActive(true);
    }

    // Every way of stopping ends here
    @Override
    public void onDestroy() {
        playing = false;
        timer.removeCallbacksAndMessages(null);
        if (player != null) player.release();
        if (session != null) session.release();
        if (focus != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);
        if (onStop != null) onStop.run();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
