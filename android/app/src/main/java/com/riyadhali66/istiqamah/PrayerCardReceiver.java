package com.riyadhali66.istiqamah;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

/** 2.29.0: an alarm fired; show that prayer's card. */
public class PrayerCardReceiver extends BroadcastReceiver {
    static final String EXTRA_ITEM = "item";
    static final String EXTRA_CHANNEL = "channel";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String item = intent.getStringExtra(EXTRA_ITEM);
        if (item == null) return;
        String channel = intent.getStringExtra(EXTRA_CHANNEL);
        try {
            JSONObject card = new JSONObject(item);
            String sound = card.optString("sound", "short");
            if ("azan".equals(sound) && AzanService.play(ctx, card)) return;
            if ("silent".equals(sound)) channel = PrayerCardScheduler.SILENT_CHANNEL;
            PrayerCardRenderer.post(ctx, channel == null ? PrayerCardScheduler.DEFAULT_CHANNEL : channel, card);
        } catch (Exception ignored) {
            // A malformed card is skipped; the next prayer still has its own alarm.
        }
    }
}
