# Online library setup (SunnahSource)

The online library is optional and off by default. It works only after the
project owner adds the SunnahSource API key to Cloudflare. The key is never
stored in this repository or in the app.

## 1. Add the key to Cloudflare (owner, once)

1. Open the Cloudflare dashboard → **Workers & Pages** → **istiqamah**.
2. **Settings** → **Variables and Secrets** → **Add**.
3. Type: **Secret**, then either:
   - **One key for everything:** Name `SUNNAHSOURCE_API_KEY`, Value = the key.
   - **A key per section** (SunnahSource may show 13): Name
     `SUNNAHSOURCE_API_KEYS`, Value = one JSON object. Fill it in Notepad first,
     then paste it:

     ```json
     {"quran":"KEY","tafseer":"KEY","wbw":"KEY","topics":"KEY","hadith":"KEY","duas":"KEY","anbiya":"KEY","sahaba":"KEY","azwaj":"KEY","seerat":"KEY","allah-names":"KEY","kalimas":"KEY","baby-names":"KEY"}
     ```

     A section missing from the list uses `"default"` if present, then
     `SUNNAHSOURCE_API_KEY`. Save and deploy.

Check: open `https://<your-worker-address>/api/ss/kalimas?lang=en`.
JSON means it works; `{"error":"not_configured"}` means the secret is missing;
`{"error":"key_rejected"}` means SunnahSource did not accept the key.

## 2. Let GitHub Pages and Android use it

The Cloudflare site uses the Worker automatically (same address). GitHub Pages
and the Android app need the Worker's address in `js/online-config.js`:

```js
export const PROXY_ORIGIN = "https://istiqamah.<your-subdomain>.workers.dev";
```

Until then, the library on those builds says it is not set up yet.

## What the Worker does

- Accepts only `GET /api/ss/<endpoint>` for the 15 SunnahSource endpoints, with
  validated parameters (`lang`, `surah` 1–114, `book`, `number`, `source`,
  `chapter`, `city`, `country`, `mode`).
- Adds `api_key` server-side, never returns it, and answers only the app's
  origins (the Cloudflare site, `riyadhali66.github.io` and the Android app).
- Maps failures to `not_configured`, `key_rejected`, `rate_limited`,
  `upstream_error`, `upstream_unreachable` or `invalid_json`.

## Content status

SunnahSource does not name its translators, editions or tafseer sources and
publishes no license. The owner approved showing it anyway (2026-12-09), so
every screen is labelled "Source: SunnahSource · translators not named". If
SunnahSource later publishes its sources, update `SOURCE-NOTICES.md` and the
labels.

## AI skills coach (2.6.0)

The coach uses Cloudflare Workers AI through the binding `AI` in
`wrangler.jsonc`, so there is no key to add. Workers AI is included in
Cloudflare's free plan with a daily allowance. To check, switch the AI coach on
in Toolkit → Skills and tap "Suggest today's steps".
`{"error":"not_configured"}` from `/api/coach` means Workers AI is not
available on the account.

