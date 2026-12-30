package io.github.ryderwanted.adhanapp;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.widget.TextView;

// The full screen shown over the lock screen while the adhan plays
public class AdhanActivity extends Activity {

    private final Runnable close = this::finish;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(R.layout.activity_adhan);
        findViewById(R.id.dismiss).setOnClickListener((button) -> dismiss());
        showPrayer(getIntent());

        AdhanService.onStop = close;
        if (!AdhanService.playing) finish(); // it ended before this screen opened
    }

    // The next adhan started while this screen was still open
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        showPrayer(intent);
    }

    private void showPrayer(Intent intent) {
        TextView name = findViewById(R.id.prayer_name);
        TextView time = findViewById(R.id.prayer_time);
        name.setText(intent.getStringExtra("name"));
        time.setText(intent.getStringExtra("time"));
    }

    private void dismiss() {
        stopService(new Intent(this, AdhanService.class));
        finish();
    }

    @Override
    public boolean onKeyDown(int key, KeyEvent event) {
        if (key == KeyEvent.KEYCODE_VOLUME_DOWN) {
            dismiss();
            return true; // true means we handled it, so the volume stays the same
        }
        return super.onKeyDown(key, event);
    }

    // Swallow the release too, so the phone doesn't beep or show its volume bar
    @Override
    public boolean onKeyUp(int key, KeyEvent event) {
        return key == KeyEvent.KEYCODE_VOLUME_DOWN || super.onKeyUp(key, event);
    }

    @Override
    protected void onDestroy() {
        if (AdhanService.onStop == close) AdhanService.onStop = null;
        super.onDestroy();
    }
}
