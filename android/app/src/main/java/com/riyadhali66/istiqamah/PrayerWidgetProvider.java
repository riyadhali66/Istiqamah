package com.riyadhali66.istiqamah;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;

/**
 * 2.32.0: home screen prayer widget: the next prayer with a live countdown, the sun's path and the
 * day's five prayers. The web app stores 30 days of finished times; this class only picks and draws.
 */
public class PrayerWidgetProvider extends AppWidgetProvider {
    static final String ACTION_TICK = "com.riyadhali66.istiqamah.WIDGET_TICK";
    private static final String PREFS = "istiqamah_prayer_widget";
    private static final String KEY_DATA = "data";
    private static final int[] COLS = {R.id.w_col0, R.id.w_col1, R.id.w_col2, R.id.w_col3, R.id.w_col4};
    private static final int[] NAMES = {R.id.w_name0, R.id.w_name1, R.id.w_name2, R.id.w_name3, R.id.w_name4};
    private static final int[] TIMES = {R.id.w_time0, R.id.w_time1, R.id.w_time2, R.id.w_time3, R.id.w_time4};
    /** The five prayers inside the six daily events (index 1 is sunrise). */
    private static final int[] PRAYER_EVENT = {0, 2, 3, 4, 5};

    static void save(Context ctx, String json) throws JSONException {
        new JSONObject(json); // reject malformed input before replacing good data
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_DATA, json).apply();
        refresh(ctx);
    }

    static void refresh(Context ctx) {
        AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(new ComponentName(ctx, PrayerWidgetProvider.class));
        for (int id : ids) draw(ctx, manager, id);
        if (ids.length > 0) arm(ctx);
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager manager, int[] ids) {
        for (int id : ids) draw(ctx, manager, id);
        arm(ctx);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager manager, int id, Bundle options) {
        draw(ctx, manager, id);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        String action = intent.getAction();
        if (ACTION_TICK.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) refresh(ctx);
    }

    @Override
    public void onDisabled(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(tick(ctx));
    }

    private static JSONObject data(Context ctx) {
        try {
            return new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_DATA, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    /** What to show at {@code now}: day and event of the next one, and the calendar day; null when the data ran out. */
    static int[] pick(JSONObject data, long now) {
        JSONArray days = data.optJSONArray("days");
        if (days == null) return null;
        int today = 0;
        for (int d = 0; d < days.length(); d++) {
            JSONObject day = days.optJSONObject(d);
            if (day != null && day.optLong("start") <= now) today = d;
        }
        for (int d = 0; d < days.length(); d++) {
            JSONObject day = days.optJSONObject(d);
            JSONArray at = day == null ? null : day.optJSONArray("at");
            for (int e = 0; at != null && e < at.length(); e++) {
                if (at.optLong(e) > now) return new int[] {d, e, today};
            }
        }
        return null;
    }

    private static void draw(Context ctx, AppWidgetManager manager, int id) {
        JSONObject data = data(ctx);
        long now = System.currentTimeMillis();
        RemoteViews views;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Map<SizeF, RemoteViews> sizes = new HashMap<>();
            sizes.put(new SizeF(110, 90), views(ctx, data, now, false));
            sizes.put(new SizeF(250, 140), views(ctx, data, now, true));
            views = new RemoteViews(sizes);
        } else {
            Bundle o = manager.getAppWidgetOptions(id);
            boolean wide = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250) >= 250
                    && o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 140) >= 140;
            views = views(ctx, data, now, wide);
        }
        manager.updateAppWidget(id, views);
    }

    static RemoteViews views(Context ctx, JSONObject data, long now, boolean wide) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), wide ? R.layout.prayer_widget : R.layout.prayer_widget_small);
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (open != null) {
            v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 0x5716, open,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        int[] at = pick(data, now);
        v.setViewVisibility(R.id.w_empty, at == null ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.w_body, at == null ? View.GONE : View.VISIBLE);
        if (at == null) {
            v.setTextViewText(R.id.w_empty, data.optString("empty", ctx.getString(R.string.widget_empty)));
            return v;
        }
        JSONArray days = data.optJSONArray("days"), names = data.optJSONArray("names");
        JSONObject day = days.optJSONObject(at[0]), today = days.optJSONObject(at[2]);
        JSONArray times = day.optJSONArray("times"), events = day.optJSONArray("at");
        if (names == null) names = new JSONArray();
        if (times == null) times = new JSONArray();
        v.setTextViewText(R.id.w_label, data.optString("next"));
        v.setTextViewText(R.id.w_name, names.optString(at[1]));
        v.setTextViewText(R.id.w_time, times.optString(at[1]));
        v.setTextViewText(R.id.w_place, data.optString("place"));
        v.setChronometerCountDown(R.id.w_count, true);
        v.setChronometer(R.id.w_count, SystemClock.elapsedRealtime() + events.optLong(at[1]) - now, null, true);
        if (!wide) return v;
        v.setTextViewText(R.id.w_date, today.optString("hijri"));
        Bitmap arc = PrayerCardRenderer.arc(ctx, events, at[1]);
        v.setViewVisibility(R.id.w_arc, arc == null ? View.INVISIBLE : View.VISIBLE);
        if (arc != null) v.setImageViewBitmap(R.id.w_arc, arc);
        for (int i = 0; i < 5; i++) {
            boolean next = PRAYER_EVENT[i] == at[1];
            v.setTextViewText(NAMES[i], names.optString(PRAYER_EVENT[i]));
            v.setTextViewText(TIMES[i], times.optString(PRAYER_EVENT[i]));
            v.setInt(COLS[i], "setBackgroundResource", next ? R.drawable.prayer_widget_next : 0);
            v.setTextColor(NAMES[i], next ? 0xFFE7D3A1 : 0xFFC9D8CF);
        }
        return v;
    }

    /** Redraws at the next prayer or at midnight, whichever comes first, without waking the phone. */
    private static void arm(Context ctx) {
        JSONObject data = data(ctx);
        long now = System.currentTimeMillis();
        int[] at = pick(data, now);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (at == null || am == null) return;
        JSONArray days = data.optJSONArray("days");
        long when = days.optJSONObject(at[0]).optJSONArray("at").optLong(at[1]);
        JSONObject tomorrow = days.optJSONObject(at[2] + 1);
        if (tomorrow != null && tomorrow.optLong("start") > now) when = Math.min(when, tomorrow.optLong("start"));
        if (PrayerCardScheduler.canExact(ctx)) am.setExact(AlarmManager.RTC, when + 500, tick(ctx));
        else am.set(AlarmManager.RTC, when + 500, tick(ctx));
    }

    private static PendingIntent tick(Context ctx) {
        return PendingIntent.getBroadcast(ctx, 0x5717,
                new Intent(ctx, PrayerWidgetProvider.class).setAction(ACTION_TICK),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
