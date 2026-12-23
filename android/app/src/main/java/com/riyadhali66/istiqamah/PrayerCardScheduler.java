package com.riyadhali66.istiqamah;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** 2.29.0: stores the next seven days of prayer cards and keeps one alarm armed per card. */
final class PrayerCardScheduler {
    static final String DEFAULT_CHANNEL = "istiqamah-reminders-v1";
    /** 2.32.0: pops up without a sound of its own: the azan plays from AzanService. */
    static final String QUIET_CHANNEL = "istiqamah-azan-v1";
    /** 2.32.0: no sound and no pop-up, for prayers set to Silent. */
    static final String SILENT_CHANNEL = "istiqamah-silent-v1";
    private static final String PREFS = "istiqamah_prayer_cards";
    private static final String KEY_ITEMS = "items";
    private static final String KEY_CHANNEL = "channel";

    private PrayerCardScheduler() {}

    /** Replaces every stored card with {@code json} and arms the future ones. Returns how many were armed. */
    static int replace(Context ctx, String channel, String json) throws JSONException {
        new JSONArray(json); // reject malformed input before touching the old schedule
        cancelAll(ctx);
        prefs(ctx).edit().putString(KEY_ITEMS, json).putString(KEY_CHANNEL, channel).apply();
        return arm(ctx);
    }

    /** Arms alarms for the stored future cards (after an update, a reboot or a new schedule). */
    static int arm(Context ctx) {
        SharedPreferences p = prefs(ctx);
        String channel = p.getString(KEY_CHANNEL, DEFAULT_CHANNEL);
        int armed = 0;
        try {
            JSONArray items = new JSONArray(p.getString(KEY_ITEMS, "[]"));
            long now = System.currentTimeMillis();
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i);
                long at = item.optLong("at", 0);
                if (at <= now) continue;
                set(ctx, item.getInt("id"), at, alarmIntent(ctx, item, channel));
                armed++;
            }
        } catch (JSONException ignored) {
            // A damaged store arms nothing; the web app writes a fresh schedule on its next open.
        }
        return armed;
    }

    static void cancelAll(Context ctx) {
        SharedPreferences p = prefs(ctx);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        try {
            JSONArray items = new JSONArray(p.getString(KEY_ITEMS, "[]"));
            for (int i = 0; i < items.length(); i++) {
                int id = items.getJSONObject(i).optInt("id", 0);
                PendingIntent pi = PendingIntent.getBroadcast(ctx, id, new Intent(ctx, PrayerCardReceiver.class),
                        PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                if (pi != null) {
                    if (am != null) am.cancel(pi);
                    pi.cancel();
                }
            }
        } catch (JSONException ignored) {
            // Nothing readable to cancel.
        }
        p.edit().remove(KEY_ITEMS).apply();
    }

    static boolean canExact(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    private static PendingIntent alarmIntent(Context ctx, JSONObject item, String channel) throws JSONException {
        Intent intent = new Intent(ctx, PrayerCardReceiver.class)
                .putExtra(PrayerCardReceiver.EXTRA_ITEM, item.toString())
                .putExtra(PrayerCardReceiver.EXTRA_CHANNEL, channel);
        return PendingIntent.getBroadcast(ctx, item.getInt("id"), intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void set(Context ctx, int id, long at, PendingIntent pi) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        if (canExact(ctx)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
