package app.istiqamah.companion;

import android.os.Bundle;
import android.view.KeyEvent;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** 2.46.0: set only while a counter is on the screen and volume counting is switched on. */
    static volatile Runnable volumeTap;

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        Runnable tap = volumeTap;
        int key = event.getKeyCode();
        if (tap == null || (key != KeyEvent.KEYCODE_VOLUME_UP && key != KeyEvent.KEYCODE_VOLUME_DOWN)) return super.dispatchKeyEvent(event);
        if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) tap.run(); // holding counts once
        return true;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 2.29.0: Istiqamah's own rich prayer card plugin.
        registerPlugin(PrayerCardPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
