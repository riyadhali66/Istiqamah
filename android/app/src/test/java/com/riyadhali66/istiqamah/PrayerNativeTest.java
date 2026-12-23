package com.riyadhali66.istiqamah;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.AlarmManager;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.media.AudioManager;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;

/** 2.32.0: the prayer widget, the azan service and the receiver that chooses between them. */
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 35, qualifiers = "w411dp-h891dp-xxhdpi")
public class PrayerNativeTest {
    private static final long MIDNIGHT = 1_798_056_000_000L, H = 3_600_000L; // 24 Dec 2026, Asia/Dubai
    private static final double[] HOURS = {5.6, 6.95, 12.28, 15.25, 17.58, 18.87};
    private Application app;

    @Before
    public void setUp() {
        app = RuntimeEnvironment.getApplication();
        shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS);
    }

    private static JSONObject data() throws Exception {
        JSONArray days = new JSONArray();
        for (int d = 0; d < 2; d++) {
            JSONArray at = new JSONArray();
            for (double h : HOURS) at.put(MIDNIGHT + d * 24 * H + (long) (h * H));
            days.put(new JSONObject().put("start", MIDNIGHT + d * 24 * H).put("hijri", (15 + d) + " Rajab 1448 AH").put("at", at)
                    .put("times", new JSONArray(new String[] {"5:36 am", "6:57 am", "12:17 pm", "3:15 pm", "5:35 pm", "6:52 pm"})));
        }
        return new JSONObject().put("place", "Al Ain City").put("next", "Next").put("empty", "Open Istiqamah")
                .put("names", new JSONArray(new String[] {"Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"})).put("days", days);
    }

    private static JSONObject card(String sound) throws Exception {
        return new JSONObject().put("id", 77).put("name", "Fajr").put("time", "5:36 am").put("label", "Now").put("sound", sound)
                .put("azan", "fajr").put("stop", "Stop azan").put("action", "Mark as prayed").put("day", "2026-12-24").put("prayer", "Fajr");
    }

    private Notification fire(String sound) throws Exception {
        new PrayerCardReceiver().onReceive(app, new Intent().putExtra(PrayerCardReceiver.EXTRA_ITEM, card(sound).toString()));
        return shadowOf((NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE)).getNotification(77);
    }

    @Test
    public void picksTheNextEventAcrossMidnightAndRunsOut() throws Exception {
        assertArrayEquals(new int[] {0, 0, 0}, PrayerWidgetProvider.pick(data(), MIDNIGHT + H));
        assertArrayEquals(new int[] {0, 3, 0}, PrayerWidgetProvider.pick(data(), MIDNIGHT + 14 * H));
        assertArrayEquals("after Isha: tomorrow's Fajr, still today's date", new int[] {1, 0, 0}, PrayerWidgetProvider.pick(data(), MIDNIGHT + 20 * H));
        assertNull(PrayerWidgetProvider.pick(data(), MIDNIGHT + 60 * H));
        assertNull(PrayerWidgetProvider.pick(new JSONObject(), MIDNIGHT));
    }

    @Test
    public void drawsBothSizes() throws Exception {
        View wide = render(true, 340, 160, MIDNIGHT + 14 * H, "widget-wide");
        assertEquals("Asr", ((TextView) wide.findViewById(R.id.w_name)).getText().toString());
        assertEquals("3:15 pm", ((TextView) wide.findViewById(R.id.w_time)).getText().toString());
        assertEquals("15 Rajab 1448 AH", ((TextView) wide.findViewById(R.id.w_date)).getText().toString());
        assertTrue(((TextView) wide.findViewById(R.id.w_count)).getText().toString().contains("1:1"));
        assertNotNull(wide.findViewById(R.id.w_col2).getBackground());
        assertNull(wide.findViewById(R.id.w_col1).getBackground());
        render(false, 165, 150, MIDNIGHT + 14 * H, "widget-small");
        View empty = render(true, 340, 160, MIDNIGHT + 90 * H, "widget-empty");
        assertEquals(View.VISIBLE, empty.findViewById(R.id.w_empty).getVisibility());
    }

    private View render(boolean wide, int wdp, int hdp, long now, String name) throws Exception {
        float d = app.getResources().getDisplayMetrics().density;
        int w = Math.round(wdp * d), h = Math.round(hdp * d);
        View v = PrayerWidgetProvider.views(app, data(), now, wide).apply(app, new FrameLayout(app));
        v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, w, h);
        Bitmap bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        v.draw(new Canvas(bitmap));
        File dir = new File("build/widget-previews");
        dir.mkdirs();
        try (FileOutputStream out = new FileOutputStream(new File(dir, name + ".png"))) {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
        return v;
    }

    @Test
    public void azanStartsTheServiceAndOthersPostACard() throws Exception {
        assertNull(fire("azan"));
        Intent started = shadowOf(app).getNextStartedService();
        assertEquals(AzanService.class.getName(), started.getComponent().getClassName());
        assertEquals(PrayerCardScheduler.DEFAULT_CHANNEL, fire("short").getChannelId());
        assertEquals(PrayerCardScheduler.SILENT_CHANNEL, fire("silent").getChannelId());
        assertNull(shadowOf(app).getNextStartedService());
    }

    @Test
    public void silentPhoneShowsOnlyTheCard() throws Exception {
        ((AudioManager) app.getSystemService(Context.AUDIO_SERVICE)).setRingerMode(AudioManager.RINGER_MODE_SILENT);
        assertNotNull(fire("azan"));
        assertNull(shadowOf(app).getNextStartedService());
    }

    @Test
    public void playingCardHasStopAndStoppingLeavesTheCard() throws Exception {
        Notification playing = PrayerCardRenderer.build(app, PrayerCardScheduler.QUIET_CHANNEL, card("azan"), true);
        assertEquals(2, playing.actions.length);
        assertEquals("Stop azan", playing.actions[0].title.toString());
        Intent play = new Intent(app, AzanService.class).setAction(AzanService.ACTION_PLAY)
                .putExtra(PrayerCardReceiver.EXTRA_ITEM, card("azan").toString());
        AzanService service = Robolectric.buildService(AzanService.class, play).create().get();
        service.onStartCommand(play, 0, 1);
        assertNotNull(shadowOf(service).getLastForegroundNotification());
        service.onStartCommand(new Intent().setAction(AzanService.ACTION_STOP), 0, 2);
        assertTrue(shadowOf(service).isStoppedBySelf());
        Notification left = shadowOf((NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE)).getNotification(77);
        assertNotNull("the card stays after the azan", left);
        assertEquals(1, left.actions.length);
    }

    @Test
    public void bothRecordingsAreBundled() {
        for (int id : new int[] {R.raw.azan, R.raw.azan_fajr}) assertNotNull(app.getResources().openRawResourceFd(id));
    }
}
