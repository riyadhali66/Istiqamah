package com.riyadhali66.istiqamah;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 2.29.0: draws the prayer card. Folded: "Now · Fajr | 5:30 am". Opened: label, prayer, big time,
 * city, the sun's path with a dot per event (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha) and the next one.
 */
final class PrayerCardRenderer {
    private static final int PINE = 0xFF174D38;
    private static final int GOLD = 0xFFD8C08A;

    private PrayerCardRenderer() {}

    static void post(Context ctx, String channel, JSONObject o) {
        if (Build.VERSION.SDK_INT >= 33
                && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(o.optInt("id"), build(ctx, channel, o, false));
    }

    /** The card itself; {@code playing} adds the Stop button while the azan sounds. */
    static Notification build(Context ctx, String channel, JSONObject o, boolean playing) {
        int id = o.optInt("id");
        String label = o.optString("label"), name = o.optString("name"), time = o.optString("time");
        String place = o.optString("place"), next = o.optString("next"), action = o.optString("action");

        RemoteViews small = new RemoteViews(ctx.getPackageName(), R.layout.prayer_card_small);
        RemoteViews big = new RemoteViews(ctx.getPackageName(), R.layout.prayer_card_big);
        for (RemoteViews v : new RemoteViews[] {small, big}) {
            v.setTextViewText(R.id.card_label, label);
            v.setTextViewText(R.id.card_name, name);
            v.setTextViewText(R.id.card_time, time);
        }
        big.setTextViewText(R.id.card_place, place);
        big.setViewVisibility(R.id.card_place, place.isEmpty() ? View.GONE : View.VISIBLE);
        big.setTextViewText(R.id.card_next, next);
        big.setViewVisibility(R.id.card_next, next.isEmpty() ? View.GONE : View.VISIBLE);
        Bitmap arc = arc(ctx, o.optJSONArray("events"), o.optInt("current", -1));
        if (arc != null) big.setImageViewBitmap(R.id.card_arc, arc);
        else big.setViewVisibility(R.id.card_arc, View.GONE);

        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, channel)
                .setSmallIcon(R.drawable.ic_stat_prayer)
                .setColor(PINE)
                .setContentTitle(name + " · " + time)
                .setContentText(next.isEmpty() ? place : next)
                .setCustomContentView(small)
                .setCustomBigContentView(big)
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setAutoCancel(true)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setWhen(o.optLong("at", System.currentTimeMillis()))
                .setShowWhen(true);
        if (open != null) {
            b.setContentIntent(PendingIntent.getActivity(ctx, id, open,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        if (playing) {
            PendingIntent stop = PendingIntent.getService(ctx, id ^ 0x20000000,
                    new Intent(ctx, AzanService.class).setAction(AzanService.ACTION_STOP),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.addAction(0, o.optString("stop", "Stop"), stop).setDeleteIntent(stop).setAutoCancel(false);
            if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
        }
        if (!action.isEmpty()) {
            Intent track = new Intent(ctx, MainActivity.class)
                    .setAction(PrayerCardPlugin.ACTION_TRACK)
                    .putExtra("day", o.optString("day"))
                    .putExtra("prayer", o.optString("prayer"))
                    .putExtra("id", id)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            b.addAction(0, action, PendingIntent.getActivity(ctx, id ^ 0x40000000, track,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return b.build();
    }

    /** The sun's path across the day: below the horizon before sunrise and after maghrib, an arch between. */
    static Bitmap arc(Context ctx, JSONArray events, int current) {
        if (events == null || events.length() != 6) return null;
        final long[] t = new long[6];
        for (int i = 0; i < 6; i++) t[i] = (long) events.optDouble(i, 0);
        if (!(t[0] < t[1] && t[1] < t[4] && t[4] < t[5])) return null;

        float d = ctx.getResources().getDisplayMetrics().density;
        int w = Math.round(150 * d), h = Math.round(72 * d);
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        final float left = 8 * d, right = w - 8 * d, top = 9 * d, base = h - 20 * d, below = 11 * d;

        Paint horizon = new Paint(Paint.ANTI_ALIAS_FLAG);
        horizon.setColor(0x26FFFFFF);
        horizon.setStrokeWidth(d);
        c.drawLine(left, base, right, base, horizon);

        Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
        line.setStyle(Paint.Style.STROKE);
        line.setStrokeWidth(2.5f * d);
        line.setStrokeCap(Paint.Cap.ROUND);
        line.setColor(0x80A9C9B8);
        Path path = new Path();
        for (int s = 0; s <= 64; s++) {
            long at = t[0] + (t[5] - t[0]) * s / 64;
            float x = x(at, t, left, right), y = y(at, t, top, base, below);
            if (s == 0) path.moveTo(x, y); else path.lineTo(x, y);
        }
        c.drawPath(path, line);

        Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int i = 0; i < 6; i++) {
            float x = x(t[i], t, left, right), y = y(t[i], t, top, base, below);
            if (i == current) {
                dot.setStyle(Paint.Style.FILL);
                dot.setColor(GOLD);
                c.drawCircle(x, y, 4.5f * d, dot);
                dot.setStyle(Paint.Style.STROKE);
                dot.setStrokeWidth(2f * d);
                dot.setColor(0xFFFFFFFF);
                c.drawCircle(x, y, 7f * d, dot);
            } else {
                dot.setStyle(Paint.Style.FILL);
                dot.setColor(i < current ? 0xE6FFFFFF : 0x66FFFFFF);
                c.drawCircle(x, y, 3.5f * d, dot);
            }
        }
        return bmp;
    }

    private static float x(long at, long[] t, float left, float right) {
        return left + (right - left) * (at - t[0]) / (float) (t[5] - t[0]);
    }

    private static float y(long at, long[] t, float top, float base, float below) {
        if (at <= t[1]) return base + below * (t[1] - at) / (float) (t[1] - t[0]);
        if (at >= t[4]) return base + below * (at - t[4]) / (float) (t[5] - t[4]);
        double f = (at - t[1]) / (double) (t[4] - t[1]);
        return base - (base - top) * (float) Math.sin(Math.PI * f);
    }
}
