package com.riyadhali66.istiqamah;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import org.json.JSONObject;

/**
 * 2.32.0: plays the whole azan at prayer time. The prayer card is its foreground notification and
 * carries a Stop button. It plays as a notification sound, so silent mode and Do Not Disturb mute it,
 * and it stops for a call or another app that takes the sound.
 */
public class AzanService extends Service {
    static final String ACTION_PLAY = "com.riyadhali66.istiqamah.AZAN_PLAY";
    static final String ACTION_STOP = "com.riyadhali66.istiqamah.AZAN_STOP";

    private MediaPlayer player;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private JSONObject item;
    private final AudioManager.OnAudioFocusChangeListener focusListener = change -> {
        if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) finish();
    };

    /** Starts the azan for a card. False when the phone is silenced or Android refuses a background start. */
    static boolean play(Context ctx, JSONObject item) {
        if (!audible(ctx)) return false;
        Intent intent = new Intent(ctx, AzanService.class).setAction(ACTION_PLAY)
                .putExtra(PrayerCardReceiver.EXTRA_ITEM, item.toString());
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) ctx.startForegroundService(intent);
            else ctx.startService(intent);
            return true;
        } catch (RuntimeException refused) { // ForegroundServiceStartNotAllowedException without exact alarms
            return false;
        }
    }

    static boolean audible(Context ctx) {
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        return am != null && am.getRingerMode() == AudioManager.RINGER_MODE_NORMAL;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || !ACTION_PLAY.equals(intent.getAction())) {
            finish();
            return START_NOT_STICKY;
        }
        try {
            JSONObject next = new JSONObject(intent.getStringExtra(PrayerCardReceiver.EXTRA_ITEM));
            release();
            item = next;
            Notification card = PrayerCardRenderer.build(this, PrayerCardScheduler.QUIET_CHANNEL, item, true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(item.optInt("id", 1), card, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(item.optInt("id", 1), card);
            }
            start("fajr".equals(item.optString("azan")) ? R.raw.azan_fajr : R.raw.azan);
        } catch (Exception e) {
            finish();
        }
        return START_NOT_STICKY;
    }

    private void start(int recording) {
        AudioAttributes attributes = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
        audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (!takeFocus(attributes)) { // on a call: the card is enough
            finish();
            return;
        }
        player = MediaPlayer.create(this, recording, attributes, audio.generateAudioSessionId());
        if (player == null) {
            finish();
            return;
        }
        player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
        player.setOnCompletionListener(p -> finish());
        player.setOnErrorListener((p, what, extra) -> {
            finish();
            return true;
        });
        player.start();
    }

    @SuppressWarnings("deprecation")
    private boolean takeFocus(AudioAttributes attributes) {
        int result;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                    .setAudioAttributes(attributes).setOnAudioFocusChangeListener(focusListener).build();
            result = audio.requestAudioFocus(focus);
        } else {
            result = audio.requestAudioFocus(focusListener, AudioManager.STREAM_NOTIFICATION,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
        }
        return result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    /** Ends playback and leaves the ordinary card (without Stop) in the shade. */
    private void finish() {
        JSONObject shown = item;
        release();
        if (shown != null) {
            stopForeground(Service.STOP_FOREGROUND_DETACH);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(shown.optInt("id", 1));
            if (!shown.optBoolean("preview")) PrayerCardRenderer.post(this, PrayerCardScheduler.QUIET_CHANNEL, shown);
        }
        stopSelf();
    }

    @SuppressWarnings("deprecation")
    private void release() {
        item = null;
        if (player != null) {
            player.setOnCompletionListener(null);
            player.setOnErrorListener(null);
            player.release();
            player = null;
        }
        if (audio != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (focus != null) audio.abandonAudioFocusRequest(focus);
            } else {
                audio.abandonAudioFocus(focusListener);
            }
        }
        focus = null;
    }

    @Override
    public void onDestroy() {
        release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
