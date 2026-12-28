package app.istiqamah.companion;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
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
    static final String ACTION_TRACK = "app.istiqamah.companion.PRAYER_TRACK";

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
        getContext().stopService(new Intent(getContext(), AzanService.class)); // 2.32.0: marking also ends the azan
        if (id != 0 && nm != null) nm.cancel(id);
        intent.setAction(Intent.ACTION_MAIN); // handled once
        notifyListeners("prayerTrack", data, true);
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        Context ctx = getContext();
        String channelId = call.getString("channelId", PrayerCardScheduler.DEFAULT_CHANNEL);
        ensureChannel(ctx, channelId, call.getString("channelName", "Prayer reminders"), true, NotificationManager.IMPORTANCE_HIGH);
        azanChannels(ctx, call);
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

    /** 2.32.0: thirty days of finished prayer times for the home screen widget. */
    @PluginMethod
    public void updateWidget(PluginCall call) {
        try {
            PrayerWidgetProvider.save(getContext(), call.getData().toString());
            call.resolve();
        } catch (Exception e) {
            call.reject("The prayer widget could not be updated", e);
        }
    }

    /** 2.32.0: asks the launcher to place the widget; {supported:false} when it cannot. */
    @PluginMethod
    public void pinWidget(PluginCall call) {
        JSObject out = new JSObject();
        out.put("supported", pin(PrayerWidgetProvider.class));
        call.resolve(out);
    }

    /** 2.46.0: the counter shown on the home screen widget. */
    @PluginMethod
    public void updateCounterWidget(PluginCall call) {
        try {
            CounterWidgetProvider.save(getContext(), call.getData().toString());
            call.resolve();
        } catch (Exception e) {
            call.reject("The counter widget could not be updated", e);
        }
    }

    /** 2.46.0: taps made on the widget since the app last asked; they are removed here. */
    @PluginMethod
    public void takeCounterTaps(PluginCall call) {
        JSObject out = new JSObject();
        out.put("taps", CounterWidgetProvider.take(getContext()));
        call.resolve(out);
    }

    /** 2.46.0: asks the launcher to place the counter widget; {supported:false} when it cannot. */
    @PluginMethod
    public void pinCounterWidget(PluginCall call) {
        JSObject out = new JSObject();
        out.put("supported", pin(CounterWidgetProvider.class));
        call.resolve(out);
    }

    /** 2.46.0: while on, the volume buttons send "volumeTap" instead of changing the volume. */
    @PluginMethod
    public void setVolumeCount(PluginCall call) {
        MainActivity.volumeTap = Boolean.TRUE.equals(call.getBoolean("on", false)) ? () -> notifyListeners("volumeTap", new JSObject()) : null;
        call.resolve();
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        CounterWidgetProvider.refresh(getContext());
    }

    @Override
    protected void handleOnDestroy() {
        MainActivity.volumeTap = null;
        super.handleOnDestroy();
    }

    private boolean pin(Class<?> provider) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false;
        AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
        return manager != null && manager.isRequestPinAppWidgetSupported()
                && manager.requestPinAppWidget(new ComponentName(getContext(), provider), null, null);
    }

    /** 2.32.0: plays the azan now from Settings; {playing:false} when the phone is on silent. */
    @PluginMethod
    public void previewAzan(PluginCall call) {
        azanChannels(getContext(), call);
        JSObject out = new JSObject();
        out.put("playing", AzanService.play(getContext(), call.getObject("item", new JSObject())));
        call.resolve(out);
    }

    @PluginMethod
    public void stopAzan(PluginCall call) {
        getContext().stopService(new Intent(getContext(), AzanService.class));
        call.resolve();
    }

    private static void azanChannels(Context ctx, PluginCall call) {
        ensureChannel(ctx, PrayerCardScheduler.QUIET_CHANNEL, call.getString("azanChannelName", "Azan"), false, NotificationManager.IMPORTANCE_HIGH);
        ensureChannel(ctx, PrayerCardScheduler.SILENT_CHANNEL, call.getString("silentChannelName", "Silent prayer cards"), false, NotificationManager.IMPORTANCE_LOW);
    }

    private static void ensureChannel(Context ctx, String id, String name, boolean sound, int importance) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(id) != null) return;
        NotificationChannel channel = new NotificationChannel(id, name, importance);
        if (!sound) channel.setSound(null, null);
        nm.createNotificationChannel(channel);
    }
}
