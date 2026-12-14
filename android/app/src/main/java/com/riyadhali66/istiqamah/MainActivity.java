package com.riyadhali66.istiqamah;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 2.29.0: Istiqamah's own rich prayer card plugin.
        registerPlugin(PrayerCardPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
