package app.istiqamah.companion;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import org.json.JSONException;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;
import java.util.TimeZone;

/**
 * 2.46.0: home screen counter: one tap counts one. Taps are kept here until the app opens and
 * collects them ({@link #take}); the web app stays the only place where counts are stored for good.
 */
public class CounterWidgetProvider extends AppWidgetProvider {
    static final String ACTION_TAP = "app.istiqamah.companion.COUNTER_TAP";
    private static final String PREFS = "istiqamah_counter_widget";
    private static final String KEY_DATA = "data";
    private static final String KEY_TAPS = "taps";

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONObject read(Context ctx, String key) {
        try {
            return new JSONObject(prefs(ctx).getString(key, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    /** The counter to show: {id, name, target, count, day, tz, hint, empty}. */
    static synchronized void save(Context ctx, String json) throws JSONException {
        new JSONObject(json); // reject malformed input before replacing good data
        prefs(ctx).edit().putString(KEY_DATA, json).commit();
        refresh(ctx);
    }

    /** Hands the taps ("day|counter id" to number) to the app and forgets them. */
    static synchronized JSONObject take(Context ctx) {
        JSONObject taps = read(ctx, KEY_TAPS);
        prefs(ctx).edit().remove(KEY_TAPS).commit();
        return taps;
    }

    static String day(JSONObject data, long now) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        String tz = data.optString("tz");
        if (!tz.isEmpty()) f.setTimeZone(TimeZone.getTimeZone(tz));
        return f.format(new Date(now));
    }

    /** Today's count: what the app last knew (only if that was today) and the taps since. */
    static int count(JSONObject data, JSONObject taps, String day) {
        int base = day.equals(data.optString("day")) ? data.optInt("count") : 0;
        return base + taps.optInt(day + "|" + data.optString("id"));
    }

    static JSONObject tapped(JSONObject data, JSONObject taps, String day) throws JSONException {
        String key = day + "|" + data.optString("id");
        JSONObject out = new JSONObject();
        for (Iterator<String> it = taps.keys(); it.hasNext(); ) {
            String k = it.next();
            out.put(k, taps.optInt(k));
        }
        return out.put(key, Math.min(100000, taps.optInt(key) + 1));
    }

    static void refresh(Context ctx) {
        AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
        if (manager == null) return;
        for (int id : manager.getAppWidgetIds(new ComponentName(ctx, CounterWidgetProvider.class))) manager.updateAppWidget(id, views(ctx));
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, views(ctx));
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        String action = intent.getAction();
        if (ACTION_TAP.equals(action)) {
            synchronized (CounterWidgetProvider.class) {
                JSONObject data = read(ctx, KEY_DATA);
                if (!data.optString("id").isEmpty()) {
                    try {
                        prefs(ctx).edit().putString(KEY_TAPS, tapped(data, read(ctx, KEY_TAPS), day(data, System.currentTimeMillis())).toString()).commit();
                    } catch (JSONException ignored) {
                        // Nothing was counted; the widget keeps showing the last saved number.
                    }
                }
            }
        }
        if (ACTION_TAP.equals(action) || Intent.ACTION_DATE_CHANGED.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) refresh(ctx);
    }

    static RemoteViews views(Context ctx) {
        JSONObject data = read(ctx, KEY_DATA);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.counter_widget);
        boolean ready = !data.optString("id").isEmpty();
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        PendingIntent app = open == null ? null : PendingIntent.getActivity(ctx, 0x5718, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent tap = PendingIntent.getBroadcast(ctx, 0x5719, new Intent(ctx, CounterWidgetProvider.class).setAction(ACTION_TAP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int n = ready ? count(data, read(ctx, KEY_TAPS), day(data, System.currentTimeMillis())) : 0, target = Math.max(1, data.optInt("target", 100));
        NumberFormat nf = NumberFormat.getIntegerInstance(Locale.forLanguageTag(data.optString("lang", "en")));
        v.setTextViewText(R.id.c_name, ready ? data.optString("name") : ctx.getString(R.string.app_name));
        v.setTextViewText(R.id.c_count, nf.format(n));
        v.setTextViewText(R.id.c_target, "/ " + nf.format(target));
        v.setTextViewText(R.id.c_hint, ready ? data.optString("hint") : ctx.getString(R.string.counter_widget_empty));
        v.setProgressBar(R.id.c_bar, target, Math.min(n, target), false);
        v.setContentDescription(R.id.c_tap, data.optString("name") + " " + nf.format(n) + " / " + nf.format(target));
        v.setOnClickPendingIntent(R.id.c_tap, ready || app == null ? tap : app);
        if (app != null) v.setOnClickPendingIntent(R.id.c_name, app);
        return v;
    }
}
