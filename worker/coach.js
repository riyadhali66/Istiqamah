// Optional AI skills coach for Istiqamah (Cloudflare Workers AI, binding "AI").
// Receives only the skill, level, daily minutes, milestone titles and an optional
// question. Never names, records or anything else from the person's data.
import { ALLOWED_ORIGINS } from "./proxy.js";

export const MODEL = "@cf/meta/llama-3.1-8b-instruct";
const LANGS = { en: "English", ar: "Arabic", ur: "Urdu", ml: "Malayalam", hi: "Hindi", ta: "Tamil", bn: "Bengali", id: "Indonesian", tr: "Turkish", fr: "French" };
const TYPES = ["language", "coding", "trading", "design", "quran", "general"];
const MODES = ["plan", "next", "ask"];

const reply = (body, status, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers } });
const str = (x, n) => typeof x === "string" && x.trim().length > 0 && x.length <= n;

function corsFor(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return {};
  if (origin !== new URL(request.url).origin && !ALLOWED_ORIGINS.includes(origin)) return null;
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
}

export function validRequest(b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return false;
  if (!MODES.includes(b.mode) || !(b.lang in LANGS)) return false;
  const s = b.skill;
  if (!s || typeof s !== "object" || !str(s.name, 60) || !TYPES.includes(s.type) || !["new", "some", "good"].includes(s.level)) return false;
  if (!Number.isInteger(s.minutes) || s.minutes < 5 || s.minutes > 120) return false;
  if (!Array.isArray(s.milestones) || s.milestones.length > 12 || !s.milestones.every((m) => m && str(m.title, 120) && typeof m.done === "boolean")) return false;
  if (b.mode === "ask" && !str(b.question, 300)) return false;
  if (b.mode !== "ask" && b.question != null) return false;
  return true;
}

export function buildMessages(b) {
  const s = b.skill, lang = LANGS[b.lang];
  const steps = s.milestones.map((m, i) => `${i + 1}. ${m.title}${m.done ? " (done)" : ""}`).join("\n") || "(none yet)";
  const current = s.milestones.find((m) => !m.done)?.title || "all milestones done";
  const system = [
    "You are a practical, kind learning coach inside a Muslim habit app.",
    "Give short, concrete steps a busy adult can do. Encourage without flattery.",
    "Never give religious rulings or fatwas. Never quote, translate or paraphrase Quran verses, hadith, duas or adhkar. For any Islamic study, advise learning with a qualified teacher.",
    "For trading or money: only education, demo practice, journaling and risk management. Never suggest specific trades, signals or promises of profit.",
    "No medical or legal advice.",
    `Write in ${lang}. Reply with JSON only: {"steps": ["..."], "tip": "..."}. Each step under 12 words. No markdown.`,
  ].join(" ");
  const task = b.mode === "plan"
    ? `Make a 6-milestone learning path for "${s.name}" (${s.type}, level: ${s.level}, ${s.minutes} minutes a day). Steps are milestones in order.`
    : b.mode === "next"
      ? `Current milestone: "${current}". Give 3 small actions for today that fit in ${s.minutes} minutes.`
      : `The learner asks: "${b.question.trim()}". Answer with up to 3 actions for their next practice of ${s.minutes} minutes.`;
  return [
    { role: "system", content: system },
    { role: "user", content: `Skill: ${s.name}\nLevel: ${s.level}\nMilestones:\n${steps}\n\n${task}` },
  ];
}

// Pulls {"steps":[...],"tip":"..."} out of a model reply and cleans it.
export function parseReply(text) {
  const raw = typeof text === "string" ? text : JSON.stringify(text ?? "");
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let j;
  try { j = JSON.parse(m[0]); } catch { return null; }
  const clean = (x) => String(x).replace(/[<>{}\[\]`*_#]/g, "").replace(/\s+/g, " ").trim();
  const steps = (Array.isArray(j.steps) ? j.steps : []).filter((x) => typeof x === "string").map(clean).filter((x) => x.length >= 3).map((x) => x.slice(0, 120)).slice(0, 8);
  const tip = typeof j.tip === "string" ? clean(j.tip).slice(0, 240) : "";
  return steps.length ? { steps, tip } : null;
}

export async function coach(request, env) {
  const headers = corsFor(request);
  if (headers === null) return reply({ error: "origin_not_allowed" }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply({ error: "method_not_allowed" }, 405, headers);
  if (!env.AI?.run) return reply({ error: "not_configured" }, 503, headers);
  const raw = await request.text();
  if (raw.length > 6000) return reply({ error: "too_large" }, 413, headers);
  let body;
  try { body = JSON.parse(raw); } catch { return reply({ error: "bad_request" }, 400, headers); }
  if (!validRequest(body)) return reply({ error: "bad_request" }, 400, headers);
  let out;
  try { out = await env.AI.run(MODEL, { messages: buildMessages(body), max_tokens: 400, temperature: 0.4 }); }
  catch { return reply({ error: "ai_unavailable" }, 502, headers); }
  const parsed = parseReply(out?.response ?? out);
  if (!parsed) return reply({ error: "ai_unreadable" }, 502, headers);
  return reply(parsed, 200, headers);
}
