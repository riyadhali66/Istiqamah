package app.istiqamah.companion;

import static org.junit.Assert.assertEquals;

import android.app.Application;
import android.content.Intent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class CounterWidgetTest {
    private static final long NOON = 1798531200000L; // 2026-12-29 08:00 UTC, 12:00 in Dubai

    private static JSONObject data() throws Exception {
        return new JSONObject("{\"id\":\"c1\",\"name\":\"Istighfar\",\"target\":100,\"count\":7,\"day\":\"2026-12-29\",\"tz\":\"Asia/Dubai\"}");
    }

    @Test
    public void tapsAddToTodayOnly() throws Exception {
        JSONObject taps = new JSONObject();
        assertEquals("2026-12-29", CounterWidgetProvider.day(data(), NOON));
        assertEquals(7, CounterWidgetProvider.count(data(), taps, "2026-12-29"));
        taps = CounterWidgetProvider.tapped(data(), taps, "2026-12-29");
        taps = CounterWidgetProvider.tapped(data(), taps, "2026-12-29");
        assertEquals(9, CounterWidgetProvider.count(data(), taps, "2026-12-29"));
        // A new day starts at zero and keeps yesterday's taps for the app to collect.
        assertEquals(0, CounterWidgetProvider.count(data(), taps, "2026-12-30"));
        taps = CounterWidgetProvider.tapped(data(), taps, "2026-12-30");
        assertEquals(1, CounterWidgetProvider.count(data(), taps, "2026-12-30"));
        assertEquals(2, taps.getInt("2026-12-29|c1"));
    }

    @Test
    public void theDayFollowsTheSavedTimeZone() throws Exception {
        assertEquals("2026-12-30", CounterWidgetProvider.day(data(), NOON + 13L * 3600000L));
    }

    @Test
    public void aTapOnTheWidgetIsKeptUntilTheAppCollectsIt() throws Exception {
        Application app = RuntimeEnvironment.getApplication();
        CounterWidgetProvider.save(app, data().toString());
        CounterWidgetProvider provider = new CounterWidgetProvider();
        for (int i = 0; i < 3; i++) provider.onReceive(app, new Intent(CounterWidgetProvider.ACTION_TAP));
        String key = CounterWidgetProvider.day(data(), System.currentTimeMillis()) + "|c1";
        assertEquals(3, CounterWidgetProvider.take(app).getInt(key));
        assertEquals(0, CounterWidgetProvider.take(app).length()); // collected once
    }

    @Test
    public void withoutACounterATapCountsNothing() throws Exception {
        Application app = RuntimeEnvironment.getApplication();
        CounterWidgetProvider.save(app, "{\"id\":\"\"}");
        new CounterWidgetProvider().onReceive(app, new Intent(CounterWidgetProvider.ACTION_TAP));
        assertEquals(0, CounterWidgetProvider.take(app).length());
    }

    @Test
    public void theWidgetShowsTheNameAndTheNumber() throws Exception {
        Application app = RuntimeEnvironment.getApplication();
        JSONObject data = data();
        CounterWidgetProvider.save(app, data.put("day", CounterWidgetProvider.day(data, System.currentTimeMillis())).toString());
        View v = CounterWidgetProvider.views(app).apply(app, new FrameLayout(app));
        assertEquals("Istighfar", ((TextView) v.findViewById(R.id.c_name)).getText().toString());
        assertEquals("7", ((TextView) v.findViewById(R.id.c_count)).getText().toString());
    }
}
