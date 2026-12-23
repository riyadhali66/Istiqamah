package com.riyadhali66.istiqamah;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 2.29.0: alarms do not survive a reboot or an app update, so re-arm the stored prayer cards. */
public class PrayerCardBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            PrayerCardScheduler.arm(ctx);
            PrayerWidgetProvider.refresh(ctx);
        }
    }
}
