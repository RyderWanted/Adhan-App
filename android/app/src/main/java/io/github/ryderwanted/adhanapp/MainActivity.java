package io.github.ryderwanted.adhanapp;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AdhanPlugin.class); // must come before super.onCreate
        registerPlugin(CompassPlugin.class);
        registerPlugin(BackupPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The colour shown for a moment before the app is drawn, so dark mode doesn't flash white
        getBridge().getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.ground));
    }
}
