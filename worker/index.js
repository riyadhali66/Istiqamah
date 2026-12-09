// Istiqamah Cloudflare Worker entry. Static app from assets; /api/ss/* goes to
// the SunnahSource proxy, which adds the SUNNAHSOURCE_API_KEY secret server-side.
// Workers allow only handler exports here, so the logic lives in proxy.js.
import { proxy } from "./proxy.js";
import { coach } from "./coach.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (/\/api\/ss\//.test(url.pathname)) return proxy(request, env);
    if (/\/api\/coach\/?$/.test(url.pathname)) return coach(request, env);
    if (url.pathname.includes("/api/")) return new Response('{"error":"not_found"}', { status: 404, headers: { "Content-Type": "application/json" } });
    return env.ASSETS.fetch(request);
  },
};
