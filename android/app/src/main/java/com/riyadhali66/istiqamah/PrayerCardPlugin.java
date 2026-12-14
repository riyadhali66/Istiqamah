package com.riyadhali66.istiqamah;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 2.29.0: Istiqamah's rich prayer card (Muslim Pro style).
 * The web app sends fully translated cards; this plugin stores them, arms one alarm per card
 * and reports the "Mark as prayed" button back to the web app as a "prayerTrack" event.
 */
@CapacitorPlugin(name = "PrayerCard")
public class PrayerCardPlugin extends Plugin {
    static final String ACTION_TRACK = "com.riyadhali66.istiqamah.PRAYER_TRACK";

    @Override
    public void load() {
        if (getActivity() != null) handleTrack(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        handleTrack(intent);
    }

    private void handleTrack(Intent intent) {
        if (intent == null || !ACTION_TRACK.equals(intent.getAction())) return;
        JSObject data = new JSObject();
        data.put("day", intent.getStringExtra("day"));
        data.put("prayer", intent.getStringExtra("prayer"));
        int id = intent.getIntExtra("id", 0);
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (id != 0 && nm != null) nm.cancel(id);
        intent.setAction(Intent.ACTION_MAIN); // handled once
        notifyListeners("prayerTrack", data, true);
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        Context ctx = getContext();
        String channelId = call.getString("channelId", PrayerCardScheduler.DEFAULT_CHANNEL);
        ensureChannel(ctx, channelId, call.getString("channelName", "Prayer reminders"));
        JSArray items = call.getArray("items", new JSArray());
        try {
            int armed = PrayerCardScheduler.replace(ctx, channelId, items.toString());
            JSObject out = new JSObject();
            out.put("count", armed);
            out.put("exact", PrayerCardScheduler.canExact(ctx));
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Prayer cards could not be scheduled", e);
        }
    }

    @PluginMethod
    public void cancelAll(PluginCall call) {
        PrayerCardScheduler.cancelAll(getContext());
        call.resolve();
    }

    private static void ensureChannel(Context ctx, String id, String name) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(id) != null) return;
        nm.createNotificationChannel(new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH));
    }
}
