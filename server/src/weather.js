/* ============================================================ space weather (11 Dec 2026)
   The galaxy's mood follows the crypto market, read from Coingecko. Two numbers come out of it:
     mood    -1..1   which way the market is going: mostly the last hour, with the last 4 hours and the day as light weights
     energy   0..1   how restless it is: how jumpy the last hour has been, against the day's own normal, and how far it moved
   and from those a word (calm, restless, storm) and an arrow (up, down, level). The room turns them into atmosphere:
   star flicker, a faint aurora, the tint of the nebula. One reading serves everyone for five minutes.
   The market is BTC, ETH and SOL together (5-minute prices for the last day, /coins/{id}/market_chart). */
const CG = "https://pro-api.coingecko.com/api/v3";
const COINS = [["bitcoin", 0.5, "BTC"], ["ethereum", 0.25, "ETH"], ["solana", 0.25, "SOL"]];
/* seconds a reading is kept. 5 minutes while the hackathon key lasts (500k credits/month, ~35k used at this rate).
   If the project moves to CoinGecko's free Demo plan (10k/month), set this to 30 * 60 (~5.8k/month). */
const KEEP = 5 * 60;
/* a typical move over each window: a move this size counts as one unit of mood */
const TYPICAL = { h1: 0.006, h4: 0.015, h24: 0.035 };
const WEIGHT = { h1: 0.7, h4: 0.2, h24: 0.1 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cors = { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "public, max-age=60" };

async function series(env, id) {
  const r = await fetch(CG + "/coins/" + id + "/market_chart?vs_currency=usd&days=1",
    { headers: { "x-cg-pro-api-key": env.COINGECKO_KEY, accept: "application/json" } });
  if (!r.ok) throw new Error("coingecko " + r.status);
  const p = (await r.json()).prices;
  if (!Array.isArray(p) || p.length < 60) throw new Error("coingecko: short series");
  return p.map(x => x[1]);
}

/* the reading, from the three price series */
export function read(sets) {
  /* one market line: each coin against where it started the day, weighted, aligned at the newest point */
  const n = Math.min(...sets.map(s => s.p.length));
  const idx = [];
  for (let i = 0; i < n; i++) {
    let v = 0;
    sets.forEach(s => { const a = s.p.slice(-n); v += s.w * (a[i] / a[0]); });
    idx.push(v);
  }
  const last = idx[n - 1], back = k => idx[Math.max(0, n - 1 - k)];
  const r1 = last / back(12) - 1, r4 = last / back(48) - 1, r24 = last / idx[0] - 1;   /* 12 points = an hour */
  const mood = Math.tanh(WEIGHT.h1 * r1 / TYPICAL.h1 + WEIGHT.h4 * r4 / TYPICAL.h4 + WEIGHT.h24 * r24 / TYPICAL.h24);
  /* jumpiness: the spread of 5-minute moves over an hour, now against the median hour of the day */
  const ret = []; for (let i = 1; i < n; i++) ret.push(Math.log(idx[i] / idx[i - 1]));
  const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length); };
  const hours = []; for (let e = 12; e <= ret.length; e += 6) hours.push(sd(ret.slice(e - 12, e)));
  const base = hours.slice().sort((a, b) => a - b)[Math.floor(hours.length / 2)] || 1e-9;
  const now = sd(ret.slice(-12)), ratio = now / base;
  const energy = clamp(0.55 * (ratio - 0.8) / 1.6 + 0.45 * Math.abs(r1) / 0.02, 0, 1);
  const level = energy < 0.34 ? "calm" : energy < 0.67 ? "restless" : "storm";
  const dir = mood > 0.2 ? "up" : mood < -0.2 ? "down" : "level";
  const pc = v => Math.round(v * 10000) / 100;
  /* each coin on its own, for the summary: price now, the hour and the day */
  const coins = sets.map(s => { const p = s.p, L = p[p.length - 1];
    return { sym: s.sym, price: L, h1: pc(L / p[Math.max(0, p.length - 13)] - 1), h24: pc(L / p[0] - 1) }; });
  return { mood: Math.round(mood * 1000) / 1000, energy: Math.round(energy * 1000) / 1000, level, dir,
    detail: { h1: pc(r1), h4: pc(r4), h24: pc(r24), jumpy: Math.round(ratio * 100) / 100 }, coins };
}

/* 11 Dec 2026, one source for the whole world. Coingecko is asked by ONE place only: the Reaches Durable Object,
   a single instance worldwide, at most once every five minutes, however many rhooms are open and wherever they are.
   Each Cloudflare data centre keeps that reading for a minute in front of it, so the object isn't asked per room either.
   If Coingecko fails, the last good reading stands (marked stale) rather than the sky going blank.
   Budget: 4 calls (3 coins + the whole market) per 5 minutes = about 35,000 a month, flat. */
export async function fetchReading(env) {
  const [sets, glob] = await Promise.all([
    Promise.all(COINS.map(async ([id, w, sym]) => ({ id, w, sym, p: await series(env, id) }))),
    /* the whole market's size and its day, for the summary (optional: the weather stands without it) */
    fetch(CG + "/global", { headers: { "x-cg-pro-api-key": env.COINGECKO_KEY, accept: "application/json" } })
      .then(r => r.ok ? r.json() : null).then(j => j && j.data ? { cap: j.data.total_market_cap.usd, d24: Math.round(j.data.market_cap_change_percentage_24h_usd * 100) / 100 } : null)
      .catch(() => null)]);
  return JSON.stringify({ at: Date.now(), ...read(sets), market: glob, source: "coingecko" });
}
export const WX_KEEP_MS = KEEP * 1000;

/* the edge: a data centre's minute-long copy, else the one global object */
export async function weather(req, env, ctx) {
  if (req.method === "OPTIONS") return new Response(null, { headers: { ...cors, "access-control-allow-methods": "GET" } });
  const key = new Request("https://rhooms.weather/v3");
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return new Response(hit.body, { headers: cors });
  try {
    const r = await env.REACHES.get(env.REACHES.idFromName("all")).fetch("https://reaches/weather");
    const out = await r.text();
    if (!r.ok) return new Response(out, { status: r.status, headers: cors });
    /* only a real reading is kept at the edge (right after a deploy the object can still be on its old code) */
    let ok = false; try { ok = typeof JSON.parse(out).level === "string"; } catch (e) {}
    if (!ok) return new Response(JSON.stringify({ error: "no weather right now" }), { status: 503, headers: { ...cors, "cache-control": "no-store" } });
    ctx.waitUntil(cache.put(key, new Response(out, { headers: { "cache-control": "public, max-age=60" } })));
    return new Response(out, { headers: cors });
  } catch (e) {
    console.error("weather:", e && e.message);
    return new Response(JSON.stringify({ error: "no weather right now" }), { status: 502, headers: cors });
  }
}
