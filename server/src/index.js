/* Rhooms worker.
   Serves the room page at /, which is always your own rhoom: its look, name, colour and voyage live
   in your browser (a minted rhoom will also keep them here, later). One socket per open rhoom goes to
   Comms, a single Durable Object that is every rhoom online at once: it counts them and carries one
   shared chat. Anyone online can read it; only a minted rhoom can talk.
   The far reaches, beacons and titans live in Reaches, further down. */
import { DurableObject } from "cloudflare:workers";
import { auth, details, readPass, rhoomsOf, isWallet } from "./wallet.js";
import { mint } from "./mint.js";
import { pay } from "./pay.js";
import { weather, fetchReading, WX_KEEP_MS } from "./weather.js";
import { readMarket, readOI, EVERY_MS } from "./market.js";
import { readChain } from "./chain.js";
import { readSpace } from "./spacewx.js";
import { readNets, netsView } from "./nets.js";

let PAGE_TAG = null, PAGE_GZ = null, PAGE_RAW = null, PAGE_HASHES = null;

/* 13 Dec: the content security policy. The page may run only its own scripts: the inline ones, named by their
   fingerprints (worked out once per deploy, below), and files from this server. Anything slipped in (a script tag,
   an onerror="...") is refused by the browser, so it can never put a fake transaction in front of a wallet.
   Report-only until CSP_ENFORCE is "1": the browser lets everything run and tells /csp-report what it would stop */
async function scriptHashes(text) {
  const bodies = [...text.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  /* the import map the page writes for three.js (served from here) */
  const v = /:'(\/vendor\/three-[0-9.]+\/)'/.exec(text);
  if (v) bodies.push(JSON.stringify({ imports: { three: v[1] + "build/three.module.min.js", "three/addons/": v[1] + "examples/jsm/" } }));
  const out = [];
  for (const b of bodies) {
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(b)));
    let t = ""; d.forEach(x => { t += String.fromCharCode(x); });
    out.push("'sha256-" + btoa(t) + "'");
  }
  return [...new Set(out)].join(" ");
}
function guard(env, url) {
  const ws = (url.protocol === "https:" ? "wss://" : "ws://") + url.host;
  const csp = ["default-src 'self'", "script-src 'self' " + PAGE_HASHES, "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data: https:", "connect-src 'self' " + ws, "worker-src 'self'",
    "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'", "frame-ancestors 'none'", "report-uri /csp-report"].join("; ");
  return { [env.CSP_ENFORCE === "1" ? "content-security-policy" : "content-security-policy-report-only"]: csp,
    "x-frame-options": "DENY", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" };
}

/* 13 Dec audit: a per-visitor limit on the routes that cost something. COST: the ones that spend the paid
   CoinGecko and Solana RPC allowances (paying with any token, the mint, signing in). HOT: the ones that wake a
   Durable Object (the free plan counts its requests and rows read per day). A browser using the app normally
   never gets near either; a script calling them in a loop is told to slow down (429) */
function limited(req, env, url) {
  const p = url.pathname, post = req.method === "POST";
  const cost = p.startsWith("/pay/") || p === "/mint/tx" || p === "/auth/verify" || p === "/auth/refresh";
  const hot = p === "/market" || p === "/oi" || p === "/csp-report" || p === "/reaches" || p === "/titans" || p.startsWith("/save/") || (p === "/beacons" && post) || /^\/rhoom\/\d+\.json$/.test(p);
  const rl = cost ? env.RL_COST : hot ? env.RL_HOT : null;
  if (!rl) return null;
  const ip = req.headers.get("cf-connecting-ip") || "anon";
  return rl.limit({ key: (cost ? "c:" : "h:") + ip }).then(r => r && r.success === false
    ? new Response(JSON.stringify({ error: "too many requests, slow down a little" }), { status: 429, headers: { "content-type": "application/json", "retry-after": "60" } })
    : null).catch(() => null);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    { const no = await limited(req, env, url); if (no) return no; }
    /* space weather: the market's mood, from Coingecko, for the sky */
    if (url.pathname === "/weather") return weather(req, env, ctx);
    /* the old disposable rooms: any link to one, or to /new, now opens your own rhoom */
    if (url.pathname === "/new" || /^\/r\/[a-z0-9-]{3,40}\/?$/.test(url.pathname))
      return Response.redirect(url.origin + "/", 301);
    /* what the market feed has been seeing: open interest by the minute and the cascades it called (for tuning) */
    if (url.pathname === "/market") return env.COMMS.get(env.COMMS.idFromName("all")).fetch(req);
    /* 14 Dec: open interest over the last day, in 15-minute steps, for the market report's charts */
    if (url.pathname === "/oi") return env.COMMS.get(env.COMMS.idFromName("all")).fetch(req);
    /* what the content security policy stopped (or would have): browsers post here; reading needs the key */
    if (url.pathname === "/csp-report") return env.COMMS.get(env.COMMS.idFromName("all")).fetch(req);
    if (url.pathname === "/comms") {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("expected a websocket", { status: 426 });
      return env.COMMS.get(env.COMMS.idFromName("all")).fetch(req);
    }
    /* wallets: sign in by signing a message; each rhoom's details for wallets and marketplaces */
    if (url.pathname.startsWith("/auth/")) return auth(req, env, url);
    if (url.pathname.startsWith("/mint/")) return mint(req, env, url);
    if (url.pathname.startsWith("/pay/")) return pay(req, env, url);
    if (url.pathname === "/collection.json" || url.pathname.startsWith("/rhoom/")) {
      /* a rhoom's details carry its journey: the totals its owner's room last saved */
      let sum = null; const m = /^\/rhoom\/(\d{1,5})\.json$/.exec(url.pathname);
      if (m) try { const r = await env.REACHES.get(env.REACHES.idFromName("all")).fetch("https://reaches/save/sum?n=" + m[1]); if (r.ok) sum = await r.json(); } catch (e) {}
      const d = details(url, sum); if (d) return d;
    }
    /* each minted rhoom's progress, kept under the rhoom (not the wallet), so it opens on any device */
    if (url.pathname.startsWith("/save/")) return env.REACHES.get(env.REACHES.idFromName("all")).fetch(req);
    /* the far reaches: one shared list of every voyage on the chart */
    if (url.pathname === "/reaches") return env.REACHES.get(env.REACHES.idFromName("all")).fetch(req);
    /* beacons: where every live rhoom is in the galaxy right now (same object, its own table) */
    if (url.pathname === "/beacons") return env.REACHES.get(env.REACHES.idFromName("all")).fetch(req);
    /* titans: who discovered each one, and every rhoom that has reached it since */
    if (url.pathname === "/titans") return env.REACHES.get(env.REACHES.idFromName("all")).fetch(req);
    if (url.pathname !== "/") {
      const a = await env.ASSETS.fetch(req);
      /* the kits carry a version in their address and three.js one in its path: a browser never needs to ask twice */
      if (a.ok && (url.pathname.startsWith("/vendor/") || (url.pathname.startsWith("/kit/") && url.searchParams.has("v")))) {
        const h = new Headers(a.headers); h.set("cache-control", "public, max-age=31536000, immutable");
        return new Response(a.body, { status: a.status, headers: h });
      }
      return a;
    }
    /* the page is always checked, but only sent again when it has changed. Its tag is worked out once
       and kept for as long as this copy of the worker lives (a deploy starts a new one) */
    let h = { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache, no-transform" };
    if (PAGE_TAG && req.headers.get("if-none-match") === PAGE_TAG) return new Response(null, { status: 304, headers: { ...h, ...guard(env, url), etag: PAGE_TAG } });
    if (!PAGE_TAG) {
      const page = await env.ASSETS.fetch(new Request(url.origin + "/room"));
      /* the page is told it is the real thing, served here, and not a lab or a preview */
      const text = (await page.text()).replace('<meta name="rhooms-live" content="0">', '<meta name="rhooms-live" content="1">');
      const body = new TextEncoder().encode(text).buffer;
      const d = await crypto.subtle.digest("SHA-1", body);
      /* kept compressed: marked no-transform (or the tag is stripped on the way out), so it is squeezed here instead */
      PAGE_GZ = await new Response(new Response(body).body.pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
      PAGE_RAW = body;
      PAGE_HASHES = await scriptHashes(text);
      PAGE_TAG = 'W/"' + [...new Uint8Array(d)].slice(0, 10).map(x => x.toString(16).padStart(2, "0")).join("") + '"';
      if (req.headers.get("if-none-match") === PAGE_TAG) return new Response(null, { status: 304, headers: { ...h, ...guard(env, url), etag: PAGE_TAG } });
    }
    h = { ...h, ...guard(env, url) };
    if (/\bgzip\b/.test(req.headers.get("accept-encoding") || ""))
      return new Response(PAGE_GZ, { encodeBody: "manual", headers: { ...h, etag: PAGE_TAG, "content-encoding": "gzip", vary: "accept-encoding" } });
    return new Response(PAGE_RAW, { headers: { ...h, etag: PAGE_TAG, vary: "accept-encoding" } });
  }
};

const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
/* 13 Dec audit: a name or a titan's title can never carry markup (the page shows text, but a line in comms once
   went in as html: see bubble() in the page). Chat text itself is shown as text and kept as typed */
const plain = (s, n) => clean(s, n).replace(/[<>"'`&\\]/g, "");
const hueOf = (h, d) => { const v = Number(h); return v >= 0 && v < 360 ? Math.round(v) : (d == null ? 0 : d); };

/* ============================================================ comms
   Every rhoom online, in one object. Each socket carries its rhoom's id, name and hue (and whether it
   may talk) in its attachment, so the object can sleep between messages and wake knowing everyone.
   The count goes out at most every couple of seconds, so a crowd arriving is one message, not thousands. */
const KEEP = 60;           /* chat lines a rhoom sees on opening */
const GAP = 2000;          /* one line per rhoom per this long */
const COUNT_EVERY = 2000;

export class Comms extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.log = null;
    this.last = new Map();   /* rhoom id -> when it last spoke (forgotten if the object sleeps; that is fine) */
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  async load() { if (!this.log) this.log = (await this.ctx.storage.get("log")) || []; return this.log; }

  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === "/market") return await this.marketLog();
    if (path === "/oi") return await this.oiDay();
    if (path === "/csp-report") return await this.cspReport(req);
    /* from Reaches only (the worker never sends /titan here): a titan's first rhoom, told to everyone */
    if (path === "/titan" && req.method === "POST") {
      try { const m = await req.json(); this.cast({ t: "titan", num: +m.num || 0, name: plain(m.name, 32), title: plain(m.title, 40) }); } catch (e) {}
      return new Response("ok");
    }
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected a websocket", { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(null);
    return new Response(null, { status: 101, webSocket: client });
  }

  at(ws) { try { return ws.deserializeAttachment(); } catch (e) { return null; } }
  online(except) {
    const ids = new Set();
    /* minted rhooms only (10 Dec): a free rhoom reads comms but isn't counted or seen */
    for (const ws of this.ctx.getWebSockets()) { if (ws === except) continue; const a = this.at(ws); if (a && a.id && a.talk) ids.add(a.id); }
    return ids.size;
  }
  send(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch (e) {} }
  cast(msg) {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) if (this.at(ws)) { try { ws.send(raw); } catch (e) {} }
  }
  /* the count changed: say so shortly, once */
  async recount() {
    if (!(await this.ctx.storage.get("countDue"))) await this.ctx.storage.put("countDue", Date.now() + COUNT_EVERY);
    await this.plan();
  }
  /* one alarm, two jobs: the count (shortly after a change) and the minute (every minute while anyone is online):
     the market (CoinGecko), the Solana pulse (the chain's own RPC) and the space weather (NOAA, open: always on) */
  feeds() { return true; }
  async plan() {
    const st = this.ctx.storage, now = Date.now();
    let t = (await st.get("countDue")) || Infinity;
    if (this.feeds() && this.ctx.getWebSockets().length) t = Math.min(t, (await st.get("mkDue")) || now);
    /* 15 Dec: with no rhoom open, open interest alone every 5 minutes, so the report's day has no gaps */
    else if (this.feeds() && this.env.COINGECKO_KEY) t = Math.min(t, (await st.get("oiDue")) || now);
    if (t === Infinity) return;
    const cur = await st.getAlarm();
    if (cur == null || cur > t) await st.setAlarm(Math.max(t, now + 50));
  }
  async alarm() {
    const st = this.ctx.storage, now = Date.now();
    const cd = await st.get("countDue");
    if (cd && now >= cd - 100) { await st.delete("countDue"); this.cast({ t: "online", n: this.online() }); }
    if (this.feeds() && this.ctx.getWebSockets().length && now >= ((await st.get("mkDue")) || 0) - 100) {
      await st.put("mkDue", now + EVERY_MS);
      await Promise.all([this.env.COINGECKO_KEY ? this.market() : null, this.env.SOLANA_RPC ? this.chain() : null, this.space(), this.nets()]);
    } else if (this.feeds() && this.env.COINGECKO_KEY && !this.ctx.getWebSockets().length && now >= ((await st.get("oiDue")) || 0) - 100) {
      await st.put("oiDue", now + OI_QUIET_MS);
      await this.oiQuiet();
    }
    await this.plan();
  }

  /* ---- the market (10 Dec 2026, src/market.js): big trades and cascades, read once a minute, sent to every rhoom ---- */
  get sql() {
    if (!this._sql) {
      this._sql = this.ctx.storage.sql;
      this._sql.exec("CREATE TABLE IF NOT EXISTS mk_log (t INTEGER, sym TEXT, price REAL, oi REAL, oi1h REAL)");
      this._sql.exec("CREATE TABLE IF NOT EXISTS mk_casc (t INTEGER, sym TEXT, side TEXT, oi1h REAL, move REAL)");
      this._sql.exec("CREATE TABLE IF NOT EXISTS ch_log (t INTEGER, tps REAL, usual REAL, r REAL)");
      /* 12 Dec: indexed by time, so the hourly clear-out and the log's "since" reads touch only the rows they need
         (unindexed, each read every row: a free-plan day's 5M rows read were gone by midday) */
      this._sql.exec("CREATE INDEX IF NOT EXISTS mk_log_t ON mk_log (t)");
      this._sql.exec("CREATE INDEX IF NOT EXISTS ch_log_t ON ch_log (t)");
      this._sql.exec("CREATE INDEX IF NOT EXISTS mk_casc_t ON mk_casc (t)");
    }
    return this._sql;
  }
  async market() {
    try {
      if (!this.mk) this.mk = (await this.ctx.storage.get("mk")) || {};
      const now = Date.now(), b = this.mk.px && this.mk.px.BTC;
      /* until there is an hour of minute prices, the hour's move comes from the conditions reading (no extra calls) */
      let wx = null;
      if (!b || !b.length || now - b[0][0] < 50 * 60 * 1000) {
        try { const r = await this.env.REACHES.get(this.env.REACHES.idFromName("all")).fetch("https://reaches/weather"); if (r.ok) wx = (await r.json()).coins || null; } catch (e) {}
      }
      const r = await readMarket(this.env, this.mk, wx);
      await this.ctx.storage.put("mk", this.mk);
      if (r.trades.length || r.cascade) this.cast({ t: "mkt", trades: r.trades, cascade: r.cascade });
      for (const x of r.rows) this.sql.exec("INSERT INTO mk_log VALUES (?, ?, ?, ?, ?)", now, x.sym, x.price, x.oi, x.oi1h);
      if (r.cascade) this.sql.exec("INSERT INTO mk_casc VALUES (?, ?, ?, ?, ?)", now, r.cascade.sym, r.cascade.side, r.cascade.oi, r.cascade.move);
      await this.prune("mk", "mk_log", now);
    } catch (e) { console.error("market:", e && e.message); }
  }
  async oiQuiet() {
    try {
      const now = Date.now(), rows = await readOI(this.env);
      for (const x of rows) this.sql.exec("INSERT INTO mk_log VALUES (?, ?, ?, ?, ?)", now, x.sym, x.price, x.oi, x.oi1h);
      await this.prune("mk", "mk_log", now);
    } catch (e) { console.error("oi quiet:", e && e.message); }
  }
  /* ---- the Solana pulse (11 Dec 2026, src/chain.js): how busy the chain is against its last six hours ---- */
  async chain() {
    try {
      const c = await readChain(this.env);
      if (!c) return;
      this.ch = c; await this.ctx.storage.put("ch", c);
      this.cast({ t: "chain", r: c.r, tps: c.tps, usual: c.usual, h: c.h, at: c.at });
      const now = Date.now();
      this.sql.exec("INSERT INTO ch_log VALUES (?, ?, ?, ?)", now, c.tps, c.usual, c.r);
      await this.prune("ch", "ch_log", now);
    } catch (e) { console.error("chain:", e && e.message); }
  }
  /* ---- live space weather (12 Dec 2026, src/spacewx.js): NOAA's Kp, forecast, solar wind and x-rays ---- */
  async space() {
    try {
      const w = await readSpace();
      if (!w) return;
      this.sw = w; await this.ctx.storage.put("sw", w);
      this.cast(Object.assign({ t: "sw" }, w));
    } catch (e) { console.error("space:", e && e.message); }
  }
  /* ---- Bitcoin and Ethereum (13 Dec 2026, src/nets.js): how busy each is against its last six hours, beside Solana ---- */
  async nets() {
    try {
      const st = (await this.ctx.storage.get("nw")) || {};
      const n = await readNets(st, this.env);
      await this.ctx.storage.put("nw", st);
      const blk = n.block; delete n.block;
      this.nw = n;
      if (n.btc || n.eth) this.cast(Object.assign({ t: "nets" }, n));
      /* a new Bitcoin block: every rhoom rings it (not sent to a rhoom that joins later) */
      if (blk) this.cast(Object.assign({ t: "btcblock" }, blk));
    } catch (e) { console.error("nets:", e && e.message); }
  }
  /* the logs keep two weeks, cleared once an hour. When it last ran is kept in storage, not in memory: this object
     sleeps between minutes (hibernation), and a memory-only mark made the "hourly" clear-out run every minute */
  async prune(k, table, now) {
    const key = "pruned_" + k, last = (await this.ctx.storage.get(key)) || 0;
    if (now - last < 3600e3) return;
    await this.ctx.storage.put(key, now);
    this.sql.exec(`DELETE FROM ${table} WHERE t < ?`, now - 14 * 864e5);
  }
  /* 13 Dec: what the browsers' content security policy reports. Kept short: one line per kind of thing stopped
     (directive, what, where), with a count, at most 80; no addresses or ids of who sent it. Read with ?k= */
  async cspReport(req) {
    const st = this.ctx.storage, url = new URL(req.url);
    if (req.method === "GET") {
      const k = await this.cspKey();
      if (!k || url.searchParams.get("k") !== k) return new Response("not found", { status: 404 });
      return new Response(JSON.stringify((await st.get("csp")) || [], null, 1), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
    }
    if (req.method !== "POST") return new Response("no", { status: 405 });
    let b; try { b = JSON.parse((await req.text()).slice(0, 8000)); } catch (e) { return new Response(null, { status: 204 }); }
    const list = Array.isArray(b) ? b.map(x => x && x.body) : [b && b["csp-report"]];
    const L = (await st.get("csp")) || [];
    const bare = u => String(u || "").replace(/[?#].*$/, "").slice(0, 160);
    for (const r of list.slice(0, 5)) {
      if (!r) continue;
      const one = { dir: String(r["effective-directive"] || r.effectiveDirective || r["violated-directive"] || "").slice(0, 40),
        blocked: bare(r["blocked-uri"] || r.blockedURL), src: bare(r["source-file"] || r.sourceFile), line: +(r["line-number"] || r.lineNumber) || 0,
        sample: String(r["script-sample"] || r.sample || "").slice(0, 80), mode: String(r.disposition || "").slice(0, 10) };
      const key = one.dir + "|" + one.blocked + "|" + one.src + "|" + one.line;
      const had = L.find(x => x.key === key), now = Date.now();
      if (had) { had.n++; had.last = now; } else { L.unshift(Object.assign({ key, n: 1, first: now, last: now }, one)); if (L.length > 80) L.length = 80; }
    }
    await st.put("csp", L);
    return new Response(null, { status: 204 });
  }
  async cspKey() {
    if (!this.env.AUTH_SECRET) return "";
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(this.env.AUTH_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const d = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("csp-read")));
    return [...d].slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("");
  }
  /* 13 Dec audit: /market is public, and working it out reads about 45,000 rows (a week of minutes). Asked for over
     and over it could spend the free plan's 5M rows a day and stop comms, so the week's part is worked out at most
     every 6 hours and the day's part every 15 minutes; everything in between is one stored copy (one row) */
  async marketLog() {
    const st = this.ctx.storage, now = Date.now();
    let W = await st.get("mlogW"), D = await st.get("mlogD");
    if (!W || now - W.at > 6 * 3600e3) { W = Object.assign({ at: now }, this.marketWeek()); await st.put("mlogW", W); }
    if (!D || now - D.at > 15 * 60e3) { D = Object.assign({ at: now }, this.marketDay()); await st.put("mlogD", D); }
    return new Response(JSON.stringify({ week: W.per, today: D.today, cascades: D.casc, chain: { last: D.last, days: W.days }, at: { week: W.at, day: D.at } }),
      { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });
  }
  /* 14 Dec: open interest over the last day for the market report: per coin, the last minute of each 15-minute step
     (price, open interest in dollars, CoinGecko's 1h change), 25 hours so the oldest point has an hour behind it.
     About 4,500 rows to work out, so like /market it is worked out at most every 15 minutes and kept as one row.
     Cascades come with pos: how far positions fell, the price's own effect taken out. Before the 14 Dec fix the log
     kept the dollar change, so those are adjusted here; since then it keeps positions already. */
  async oiDay() {
    const st = this.ctx.storage, now = Date.now();
    let O = await st.get("mlogO");
    if (!O || now - O.at > 15 * 60e3) {
      const since = now - 25 * 3600e3, FIX = Date.UTC(2026, 11, 14, 23, 12);
      const rows = this.sql.exec("SELECT sym, CAST(t / 900000 AS INTEGER) AS b, MAX(t) AS t, price, oi, oi1h FROM mk_log WHERE t > ? GROUP BY sym, b ORDER BY b", since).toArray();
      const coins = {};
      for (const r of rows) (coins[r.sym] = coins[r.sym] || []).push([r.t, r.price, Math.round(r.oi), r.oi1h == null ? null : Math.round(r.oi1h * 100) / 100]);
      const casc = this.sql.exec("SELECT t, sym, side, oi1h, move FROM mk_casc WHERE t > ? ORDER BY t", since).toArray().map(c => ({
        t: c.t, sym: c.sym, side: c.side, move: c.move,
        pos: Math.round((c.t < FIX ? ((1 + c.oi1h / 100) / (1 + c.move / 100) - 1) * 100 : c.oi1h) * 10) / 10 }))
        .filter(c => c.pos <= -1.5);   /* only the ones the fixed rule calls a cascade (its line, OI_DROP in market.js) */
      O = { at: now, coins, casc }; await st.put("mlogO", O);
    }
    return new Response(JSON.stringify(O), { headers: Object.assign({ "content-type": "application/json", "cache-control": "public, max-age=300" }, CORS) });
  }
  marketDay() {
    const day = Date.now() - 864e5;
    return {
      today: this.sql.exec("SELECT sym, MIN(oi1h) AS deepest FROM mk_log WHERE t > ? GROUP BY sym", day).toArray(),
      casc: this.sql.exec("SELECT t, sym, side, oi1h, move FROM mk_casc ORDER BY t DESC LIMIT 50").toArray(),
      last: this.sql.exec("SELECT t, tps, usual, r FROM ch_log ORDER BY t DESC LIMIT 1").toArray()[0] || null
    };
  }
  /* per coin: the deepest hourly open-interest falls seen, how many minutes passed the cascade line, and the cascades called */
  marketWeek() {
    const week = Date.now() - 7 * 864e5;
    const per = this.sql.exec("SELECT sym, COUNT(*) AS minutes, MIN(oi1h) AS deepest, SUM(CASE WHEN oi1h <= -1.5 THEN 1 ELSE 0 END) AS past_line, MAX(t) AS last FROM mk_log WHERE t > ? GROUP BY sym", week).toArray();
    /* the Solana pulse: per day the busiest ratio and the minutes past the wave line (1.3x) */
    return { per,
      days: this.sql.exec("SELECT CAST(t / 86400000 AS INTEGER) AS day, COUNT(*) AS minutes, MAX(r) AS busiest, SUM(CASE WHEN r >= 1.3 THEN 1 ELSE 0 END) AS past_wave, ROUND(AVG(tps)) AS avg_tps FROM ch_log WHERE t > ? GROUP BY day ORDER BY day DESC", week).toArray()
    };
  }

  /* who may talk: a rhoom holder. The pass says which wallet (from the sign-in); 13 Dec audit: the chain is asked
     whether it still holds a rhoom (kept 5 minutes per wallet), so a rhoom sold on stops talking. If the chain can't
     be reached, the pass alone decides, as before. OPEN_CHAT=1 lets anyone, for testing. Returns { talk, w } */
  async whoIs(hello) {
    const p = await readPass(this.env, hello.pass), w = p && isWallet(p.w) ? p.w : "";
    if (this.env.OPEN_CHAT === "1") return { talk: true, w };
    if (!w || !(p.n > 0)) return { talk: false, w };
    const c = this.held || (this.held = new Map()), now = Date.now();
    let h = c.get(w);
    if (!h || now - h.at > 5 * 60e3) {
      try { h = { at: now, n: (await rhoomsOf(this.env, w)).length }; c.set(w, h); if (c.size > 2000) c.delete(c.keys().next().value); }
      catch (e) { h = { at: now - 4 * 60e3, n: p.n }; }   /* chain unreachable: trust the pass, ask again in a minute */
    }
    return { talk: h.n > 0, w };
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 2000) return;
    let msg; try { msg = JSON.parse(raw); } catch (e) { return; }
    const a = this.at(ws);

    if (msg.t === "hello") {
      const id = String(msg.me || "");
      if (!/^[a-z0-9]{8,24}$/.test(id)) return ws.close(4002, "bad id");
      const who = await this.whoIs(msg);
      /* the same rhoom in a second tab takes over from the first. 13 Dec audit: a rhoom's id shows on its chat lines,
         so a takeover of a signed-in rhoom needs the same wallet; anyone else using its id is turned away instead */
      for (const o of this.ctx.getWebSockets()) {
        const b = this.at(o);
        if (o === ws || !b || b.id !== id) continue;
        if (b.w && b.w !== who.w) { this.send(ws, { t: "taken" }); try { ws.close(4003, "taken"); } catch (e) {} return; }
      }
      for (const o of this.ctx.getWebSockets()) {
        const b = this.at(o);
        if (o !== ws && b && b.id === id) { this.send(o, { t: "replaced" }); try { o.close(4001, "replaced"); } catch (e) {} }
      }
      const me = { id, name: clean(msg.name, 32) || "rhoom", hue: hueOf(msg.hue), talk: who.talk, w: who.w };
      ws.serializeAttachment(me);
      this.send(ws, { t: "welcome", you: id, talk: me.talk, log: await this.load(), online: this.online() });
      await this.recount();   /* and, with someone online, the market's minute starts if it had stopped */
      /* the chain's last reading straight away, so a new rhoom's sky does not wait a minute for it */
      if (!this.ch) this.ch = (await this.ctx.storage.get("ch")) || null;
      if (this.ch && Date.now() - this.ch.at < 10 * 60e3) this.send(ws, { t: "chain", r: this.ch.r, tps: this.ch.tps, usual: this.ch.usual, h: this.ch.h || [], at: this.ch.at });
      /* and the space weather's */
      if (!this.sw) this.sw = (await this.ctx.storage.get("sw")) || null;
      if (this.sw && Date.now() - this.sw.at < 15 * 60e3) this.send(ws, Object.assign({ t: "sw" }, this.sw));
      /* and Bitcoin's and Ethereum's (rebuilt from storage if this object has just woken) */
      if (!this.nw) { const st = await this.ctx.storage.get("nw"); if (st) this.nw = netsView(st); }
      if (this.nw && (this.nw.btc || this.nw.eth)) this.send(ws, Object.assign({ t: "nets" }, this.nw));
      return;
    }
    if (!a) return;

    if (msg.t === "me") {
      /* a rename or a new colour: lines from now on carry it */
      a.name = clean(msg.name, 32) || a.name; a.hue = hueOf(msg.hue, a.hue);
      ws.serializeAttachment(a);
    } else if (msg.t === "chat") {
      if (!a.talk) return this.send(ws, { t: "mute" });
      const text = clean(msg.text, 240); if (!text) return;
      const now = Date.now();
      /* one line every two seconds per wallet (13 Dec audit: was per socket, so more sockets meant more lines) */
      const k = a.w || a.id;
      if (now - (this.last.get(k) || 0) < GAP) return this.send(ws, { t: "slow" });
      this.last.set(k, now); if (this.last.size > 5000) this.last.delete(this.last.keys().next().value);
      const m = { who: a.id, name: a.name, hue: a.hue, text, ts: now };
      const log = await this.load();
      log.push(m); if (log.length > KEEP) log.splice(0, log.length - KEEP);
      await this.ctx.storage.put("log", log);
      this.cast({ t: "chat", m });
    }
  }
  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 ? 1000 : code, "bye"); } catch (e) {}
    await this.recount();
  }
  async webSocketError(ws) { return this.webSocketClose(ws, 1011); }
}

/* ============================================================ the far reaches
   One list for everyone: each voyage that opted in, ranked by distance.
   An entry belongs to a voyage, not a room (rooms are forgotten when the host
   leaves; the voyage lives on in the host's browser). The browser makes an id
   and a secret key on opting in; only the key's hash is kept here.
   Distance is checked against real time: a voyage cannot gain more than
   0.02 ly a minute (with a little slack) since its last report. */
const LYMIN = 0.02;
const FIRST_CAP = 200;        /* a voyage arriving for the first time: no more than this */
const TOP = 100;
const OI_QUIET_MS = 5 * 60 * 1000;   /* open interest's read with no rhoom open (one CoinGecko call) */
const SAVE_HELD = 5 * 60 * 1000;   /* how long a wallet's rhooms are trusted before the chain is asked again */
const SAVE_MAX = 1800000;          /* a saved rhoom, packed (a row may hold 2 MB; a long voyage packs well under one) */
const json = (o, status) => new Response(JSON.stringify(o), {
  status: status || 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });
async function hash(k) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
const fin = (v, lo, hi) => typeof v === "number" && isFinite(v) && v >= lo && v <= hi;

export class Reaches extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reach (
      id TEXT PRIMARY KEY, kh TEXT, name TEXT, hex TEXT, ly REAL, min REAL, route TEXT, first INTEGER, at INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS beacon (
      id TEXT PRIMARY KEY, kh TEXT, name TEXT, hex TEXT, x REAL, y REAL, leg TEXT, at INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS titan (
      place TEXT, id TEXT, kh TEXT, name TEXT, hex TEXT, at INTEGER, PRIMARY KEY (place, id))`);
    /* 10 Dec 2026, minted only: the far reaches, titans and scans hold minted rhooms alone. Each row keeps the
       wallet that sent it; anything from before (no wallet) is let go */
    for (const t of ["reach", "beacon", "titan"]) {
      try { this.sql.exec(`ALTER TABLE ${t} ADD COLUMN w TEXT DEFAULT ''`); } catch (e) {}
      if (t === "reach") try { this.sql.exec(`ALTER TABLE reach ADD COLUMN rn INTEGER DEFAULT 0`); } catch (e) {}   /* its rhoom's number (11 Dec) */
      this.sql.exec(`DELETE FROM ${t} WHERE w IS NULL OR w = ''`);
    }
  }
  /* 11 Dec 2026: each minted rhoom's saved progress (log, room, sound, far reaches key), under its number */
  ensureSave() {
    if (this.saveOk) return;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS save (n INTEGER PRIMARY KEY, w TEXT, at INTEGER, focus REAL, sum TEXT, data TEXT)`);
    this.saveOk = true;
  }
  /* the wallet behind a report, if its pass says it holds a rhoom */
  async owner(b) { const o = await this.ownerOf(b); return o ? o.w : ""; }
  /* 11 Dec: the wallet and its rhoom's number, from the chain (asked again every few minutes); if the chain can't
     be reached, the pass alone, without a number */
  async ownerOf(b) {
    try { const h = await this.holder(b && b.pass); if (h) return h.list.length ? { w: h.w, rn: h.list[0].n } : null; } catch (e) {}
    const p = await readPass(this.env, b && b.pass); return p && p.n > 0 ? { w: p.w, rn: 0 } : null;
  }
  row(r, F) { return { id: r.id, name: r.name, num: r.rn || 0, hex: r.hex, ly: r.ly, h: Math.round(r.min / 60), t: (F && F.get(r.id)) || 0, route: JSON.parse(r.route || "[]") }; }
  /* the first rhoom on each titan (earliest, then lowest id, as in a titan's list) */
  firsts() { return `SELECT place, id FROM titan t WHERE NOT EXISTS (SELECT 1 FROM titan u WHERE u.place = t.place
      AND (u.at < t.at OR (u.at = t.at AND u.id < t.id)))`; }
  /* titans each rhoom discovered */
  found() { return new Map([...this.sql.exec(`SELECT id, COUNT(*) AS n FROM (${this.firsts()}) GROUP BY id`)].map(r => [r.id, r.n])); }

  /* space weather (11 Dec): the only place that asks Coingecko. One reading, kept (in memory and on disk) for five
     minutes; requests that arrive while it is being fetched wait on the same fetch; a failed fetch keeps the old one */
  async wx() {
    const H = { "content-type": "application/json" };
    if (!this.wxLast) {
      this.sql.exec(`CREATE TABLE IF NOT EXISTS wx (k INTEGER PRIMARY KEY, at INTEGER, body TEXT)`);
      const r = [...this.sql.exec("SELECT at, body FROM wx WHERE k = 1")][0];
      if (r) this.wxLast = { at: r.at, body: r.body };
    }
    const now = Date.now();
    if (this.wxLast && now - this.wxLast.at < WX_KEEP_MS) return new Response(this.wxLast.body, { headers: H });
    if (!this.wxBusy) this.wxBusy = fetchReading(this.env).then(body => {
      this.wxLast = { at: Date.now(), body };
      this.sql.exec("INSERT OR REPLACE INTO wx (k, at, body) VALUES (1, ?, ?)", this.wxLast.at, body);
      return body;
    }).finally(() => { this.wxBusy = null; });
    try { return new Response(await this.wxBusy, { headers: H }); }
    catch (e) {
      console.error("weather:", e && e.message);
      if (this.wxLast) { const o = JSON.parse(this.wxLast.body); o.stale = true; return new Response(JSON.stringify(o), { headers: H }); }
      return new Response(JSON.stringify({ error: "no weather right now" }), { status: 502, headers: H });
    }
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/weather") return this.wx();
    if (url.pathname === "/beacons") return this.beacons(req);
    if (url.pathname.startsWith("/save/")) return this.saves(req, url);
    if (url.pathname === "/titans") return this.titans(req);
    if (req.method === "GET") {
      const F = this.found();
      const top = [...this.sql.exec("SELECT * FROM reach ORDER BY ly DESC LIMIT ?", TOP)].map(r => this.row(r, F));
      const titans = [...F.values()].reduce((a, n) => a + n, 0);
      const n = [...this.sql.exec("SELECT COUNT(*) AS n FROM reach")][0].n;
      let me = null;
      const id = url.searchParams.get("me");
      if (id && !top.some(r => r.id === id)) {
        const r = [...this.sql.exec("SELECT * FROM reach WHERE id = ?", id)][0];
        if (r) { me = this.row(r, F); me.rank = [...this.sql.exec("SELECT COUNT(*) AS n FROM reach WHERE ly > ?", r.ly)][0].n + 1; }
      }
      return json({ rooms: top, me, n, titans });
    }
    if (req.method !== "POST") return json({ error: "method" }, 405);
    let b; try { b = await req.json(); } catch (e) { return json({ error: "bad json" }, 400); }
    if (!b || !/^[a-z0-9]{12,24}$/.test(b.id || "") || !/^[0-9a-f]{32}$/.test(b.key || "")) return json({ error: "bad id" }, 400);
    const kh = await hash(b.key);
    let old = [...this.sql.exec("SELECT * FROM reach WHERE id = ?", b.id)][0];
    if (old && old.kh !== kh) return json({ error: "not yours" }, 403);
    if (b.off) { if (old) this.sql.exec("DELETE FROM reach WHERE id = ?", b.id); return json({ ok: true, off: true }); }
    const o = await this.ownerOf(b), w = o ? o.w : "";
    if (!w) return json({ error: "only minted rhooms reach the far reaches" }, 403);
    /* 13 Dec audit: one place on the chart per wallet. A new id from the same wallet (a cleared browser, another
       device) takes over its old entry and carries on from it, speed limits and all, instead of adding a second */
    const mineRows = [...this.sql.exec("SELECT * FROM reach WHERE w = ? AND id != ? ORDER BY ly DESC", w, b.id)];
    if (mineRows.length) {
      if (!old) old = mineRows[0];
      this.sql.exec("DELETE FROM reach WHERE w = ? AND id != ?", w, b.id);
    }

    const name = plain(b.name, 32), hex = /^#[0-9a-f]{6}$/i.test(b.hex || "") ? b.hex.toLowerCase() : "#ffb070";
    if (!name || !fin(b.ly, 0, 1e6) || !fin(b.min, 0, 1e8)) return json({ error: "bad numbers" }, 400);
    let route = Array.isArray(b.route) ? b.route.slice(0, 48) : [];
    route = route.filter(p => Array.isArray(p) && fin(p[0], -1e5, 1e5) && fin(p[1], -1e5, 1e5))
      .map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]);
    const now = Date.now();
    let ly = b.ly, min = b.min;
    if (old) {
      /* no faster than real time allows since the last report */
      /* the slack grows with the time passed too, so posting often gains nothing */
      const mins = (now - old.at) / 6e4;
      ly = Math.min(ly, old.ly + mins * LYMIN * 1.1 + Math.min(0.3, mins * 0.01));
      min = Math.min(min, old.min + mins * 1.1 + Math.min(15, mins * 0.5));
    } else {
      /* 13 Dec audit: a first report can't claim more than the rhoom's own saved progress shows (was up to 200 ly
         at once). With no save yet, a little: about one long trip's worth */
      this.ensureSave();
      const sv = o.rn ? [...this.sql.exec("SELECT focus, sum FROM save WHERE n = ?", o.rn)][0] : null;
      let capLy = 2, capMin = 120;
      if (sv) { let sm = {}; try { sm = JSON.parse(sv.sum || "{}") || {}; } catch (e) {}
        capLy = Math.max(2, (+sm.ly || 0) + 0.5); capMin = Math.max(120, (+sv.focus || 0) + 30); }
      ly = Math.min(ly, FIRST_CAP, capLy); min = Math.min(min, FIRST_CAP / LYMIN * 1.1, capMin);
    }
    ly = Math.round(ly * 100) / 100; min = Math.round(min);
    this.sql.exec(`INSERT INTO reach (id, kh, name, hex, ly, min, route, first, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, hex = excluded.hex, ly = excluded.ly, min = excluded.min,
      route = excluded.route, at = excluded.at`,
      b.id, kh, name, hex, ly, min, JSON.stringify(route), old ? old.first : now, now);   /* old may be this wallet's earlier entry */
    this.sql.exec("UPDATE reach SET w = ?, rn = CASE WHEN ? > 0 THEN ? ELSE rn END WHERE id = ?", w, o.rn, o.rn, b.id);
    return json({ ok: true, ly, h: Math.round(min / 60) });
  }

  /* ---------- titans: discovered by, and since ----------
     The first rhoom to arrive at a titan is kept on it for good; every rhoom that arrives after is added in order.
     One entry per rhoom per titan. Same id and key as the far reaches. A rhoom cannot log two arrivals
     closer together than the shortest trip allows. */
  titanList(place, me) {
    const rows = [...this.sql.exec("SELECT id, name, hex, at FROM titan WHERE place = ? ORDER BY at ASC, id ASC LIMIT ?", place, TITAN_SHOW)];
    const n = [...this.sql.exec("SELECT COUNT(*) AS n FROM titan WHERE place = ?", place)][0].n;
    let you = 0;
    if (me) { const r = [...this.sql.exec("SELECT at FROM titan WHERE place = ? AND id = ?", place, me)][0];
      if (r) you = [...this.sql.exec("SELECT COUNT(*) AS n FROM titan WHERE place = ? AND at < ?", place, r.at)][0].n + 1; }
    return { place, n, you, list: rows.map(r => ({ name: r.name, hex: r.hex, at: r.at, me: !!me && r.id === me })) };
  }
  async titans(req) {
    const url = new URL(req.url);
    if (req.method === "GET") {
      const place = url.searchParams.get("place") || "", me = url.searchParams.get("me") || "";
      /* no place: the titans this rhoom discovered */
      if (!place && /^[a-z0-9]{12,24}$/.test(me))
        return json({ mine: [...this.sql.exec(`SELECT place FROM (${this.firsts()}) WHERE id = ? LIMIT 500`, me)].map(r => r.place) });
      if (!PLACE.test(place)) return json({ error: "bad place" }, 400);
      return json(this.titanList(place, /^[a-z0-9]{12,24}$/.test(me) ? me : ""));
    }
    if (req.method !== "POST") return json({ error: "method" }, 405);
    let b; try { b = await req.json(); } catch (e) { return json({ error: "bad json" }, 400); }
    if (!b || !/^[a-z0-9]{12,24}$/.test(b.id || "") || !/^[0-9a-f]{32}$/.test(b.key || "") || !PLACE.test(b.place || ""))
      return json({ error: "bad id" }, 400);
    const kh = await hash(b.key);
    const own = await this.ownerOf(b), w = own ? own.w : "";
    if (!w) return json({ error: "only minted rhooms claim titans" }, 403);
    const r = [...this.sql.exec("SELECT kh FROM reach WHERE id = ?", b.id)][0] || [...this.sql.exec("SELECT kh FROM titan WHERE id = ? LIMIT 1", b.id)][0];
    if (r && r.kh !== kh) return json({ error: "not yours" }, 403);
    const name = plain(b.name, 32), hex = /^#[0-9a-f]{6}$/i.test(b.hex || "") ? b.hex.toLowerCase() : "#ffb070";
    if (!name) return json({ error: "bad name" }, 400);
    const now = Date.now();
    /* a renamed rhoom shows its new name on every titan it has reached */
    this.sql.exec("UPDATE titan SET name = ?, hex = ? WHERE id = ?", name, hex, b.id);
    const had = [...this.sql.exec("SELECT at FROM titan WHERE place = ? AND id = ?", b.place, b.id)][0];
    if (!had) {
      /* 13 Dec audit: the shortest trip between two titans is held per wallet, not per id (a wallet could make ids) */
      const last = [...this.sql.exec("SELECT MAX(at) AS at FROM titan WHERE id = ? OR w = ?", b.id, w)][0];
      if (last && last.at && now - last.at < TITAN_GAP) return json({ error: "too soon" }, 429);
      this.sql.exec("INSERT INTO titan (place, id, kh, name, hex, at, w) VALUES (?, ?, ?, ?, ?, ?, ?)", b.place, b.id, kh, name, hex, now, w);
    }
    const out = Object.assign(this.titanList(b.place, b.id), { fresh: !had });
    /* 11 Dec: the first rhoom on a titan is told to every open rhoom, in the chat */
    if (!had && out.you === 1) {
      const msg = { num: own.rn || 0, name, title: plain(b.title, 40) };
      try { await this.env.COMMS.get(this.env.COMMS.idFromName("all")).fetch("https://comms/titan", { method: "POST", body: JSON.stringify(msg) }); } catch (e) {}
    }
    return json(out);
  }

  /* ---------- saves: a minted rhoom's progress, so it opens the same on any device ----------
     The wallet's pass says who; the chain says which rhooms that wallet holds right now (asked again every few
     minutes), and its lowest-numbered one is its rhoom. The record belongs to the rhoom: if it changes hands,
     its journey goes with it. Two devices: the newer save wins, unless it carries less focus than the one it
     would replace without having seen it (then the page is told, and takes the saved one when next opened). */
  async holder(pass) {
    const p = await readPass(this.env, pass);
    if (!p || !isWallet(p.w)) return null;
    const c = this.held || (this.held = new Map()), now = Date.now();
    let h = c.get(p.w);
    if (!h || now - h.at > (h.list.length ? SAVE_HELD : 15000)) { h = { at: now, list: await rhoomsOf(this.env, p.w) }; c.set(p.w, h); }
    return { w: p.w, list: h.list };
  }
  async saves(req, url) {
    this.ensureSave();
    if (url.pathname === "/save/sum") {
      const n = +url.searchParams.get("n");
      const r = [...this.sql.exec("SELECT sum FROM save WHERE n = ?", n)][0];
      return json(r ? JSON.parse(r.sum || "null") : null);
    }
    if (req.method !== "POST") return json({ error: "method" }, 405);
    let b; try { b = await req.json(); } catch (e) { return json({ error: "bad json" }, 400); }
    let who; try { who = await this.holder(b && b.pass); } catch (e) { return json({ error: "could not reach the chain, try again" }, 502); }
    if (!who) return json({ error: "sign in again" }, 401);
    if (!who.list.length) return json({ error: "only minted rhooms are saved" }, 403);
    const n = who.list[0].n;
    const row = [...this.sql.exec("SELECT at, focus FROM save WHERE n = ?", n)][0];
    if (url.pathname === "/save/get") {
      if (!row) return json({ n, none: true });
      if (b.since === row.at) return json({ n, at: row.at, same: true });
      const d = [...this.sql.exec("SELECT data FROM save WHERE n = ?", n)][0];
      return json({ n, at: row.at, focus: row.focus, data: d.data });
    }
    if (url.pathname === "/save/put") {
      const data = b.data, focus = b.focus;
      if (typeof data !== "string" || !data.length || data.length > SAVE_MAX || !/^[A-Za-z0-9+/=]+$/.test(data)) return json({ error: "bad data" }, 400);
      if (!fin(focus, 0, 1e8)) return json({ error: "bad numbers" }, 400);
      const s = b.sum || {}, sum = {};
      for (const k of ["h", "ly", "worlds", "titans", "found"]) sum[k] = fin(s[k], 0, 1e9) ? Math.round(s[k] * 100) / 100 : 0;
      if (row && b.base !== row.at && focus < row.focus) return json({ n, conflict: true, at: row.at, focus: row.focus }, 409);
      const at = Math.max(Date.now(), row ? row.at + 1 : 0);
      this.sql.exec(`INSERT INTO save (n, w, at, focus, sum, data) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(n) DO UPDATE SET w = excluded.w, at = excluded.at, focus = excluded.focus, sum = excluded.sum, data = excluded.data`,
        n, who.w, at, focus, JSON.stringify(sum), data);
      return json({ n, at });
    }
    return json({ error: "not found" }, 404);
  }

  /* ---------- beacons: live rhooms and where they are ----------
     A rhoom that is open reports its place in the galaxy (light-years) every 20 seconds or so,
     with the leg it is on if it is travelling, so others can follow it between reports.
     Quiet for LIVE and it drops off the list; quiet for ten minutes and it is forgotten.
     Same id and key scheme as the far reaches. Moves are held to the real speed limit. */
  async beacons(req) {
    const now = Date.now();
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (req.method === "GET") {
      this.sql.exec("DELETE FROM beacon WHERE at < ?", now - FORGET);
      const rhooms = [...this.sql.exec("SELECT id, name, hex, x, y, leg, at FROM beacon WHERE at > ? ORDER BY at DESC LIMIT ?", now - LIVE, MAXLIVE)]
        .map(r => ({ id: r.id, name: r.name, hex: r.hex, x: r.x, y: r.y, leg: r.leg ? JSON.parse(r.leg) : null, age: now - r.at }));
      return cjson({ now, rhooms });
    }
    if (req.method !== "POST") return cjson({ error: "method" }, 405);
    /* plain text, so a browser posts it without asking first (and sendBeacon can say goodbye) */
    let b; try { b = JSON.parse(await req.text()); } catch (e) { return cjson({ error: "bad json" }, 400); }
    if (!b || !/^[a-z0-9]{12,24}$/.test(b.id || "") || !/^[0-9a-f]{32}$/.test(b.key || "")) return cjson({ error: "bad id" }, 400);
    const kh = await hash(b.key);
    const old = [...this.sql.exec("SELECT * FROM beacon WHERE id = ?", b.id)][0];
    if (old && old.kh !== kh) return cjson({ error: "not yours" }, 403);
    if (b.off) { if (old) this.sql.exec("DELETE FROM beacon WHERE id = ?", b.id); return cjson({ ok: true, off: true }); }
    const w = await this.owner(b);
    if (!w) return cjson({ error: "only minted rhooms are heard" }, 403);
    const name = plain(b.name, 32) || "a rhoom", hex = /^#[0-9a-f]{6}$/i.test(b.hex || "") ? b.hex.toLowerCase() : "#ffb070";
    if (!fin(b.x, -1e6, 1e6) || !fin(b.y, -1e6, 1e6)) return cjson({ error: "bad numbers" }, 400);
    let x = b.x, y = b.y, held = false;
    if (old) {
      /* no further than real time allows since the last report */
      const mins = (now - old.at) / 6e4, max = mins * LYMIN * 1.1 + Math.min(0.3, mins * 0.01) + 0.02;
      const dx = x - old.x, dy = y - old.y, d = Math.hypot(dx, dy);
      if (d > max) { x = old.x + dx / d * max; y = old.y + dy / d * max; held = true; }
    }
    /* the leg: from, to, and when (ms). Kept only if it is a real trip at no more than the speed limit */
    let leg = null; const L = b.leg;
    if (!held && L && ["fx", "fy", "tx", "ty", "s", "e"].every(k => fin(L[k], -1e13, 1e13))) {
      const dist = Math.hypot(L.tx - L.fx, L.ty - L.fy), mins = (L.e - L.s) / 6e4;
      if (dist <= 4 && L.e > now && L.s <= now + 5000 && mins >= dist / LYMIN * 0.9 && mins <= 240)
        leg = { fx: L.fx, fy: L.fy, tx: L.tx, ty: L.ty, s: Math.round(L.s), e: Math.round(L.e) };
    }
    this.sql.exec(`INSERT INTO beacon (id, kh, name, hex, x, y, leg, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, hex = excluded.hex, x = excluded.x, y = excluded.y,
      leg = excluded.leg, at = excluded.at`,
      b.id, kh, name, hex, x, y, leg ? JSON.stringify(leg) : null, now);
    this.sql.exec("UPDATE beacon SET w = ? WHERE id = ?", w, b.id);
    return cjson({ ok: true, x, y, held, leg: !!leg });
  }
}

const PLACE = /^-?\d{1,7}:-?\d{1,7}:-?\d{1,7}:\d{1,3}$/;   /* a place in the galaxy: its cell and its number in it */
const TITAN_SHOW = 60;              /* names sent with a titan; the count covers the rest */
const TITAN_GAP = 9 * 60 * 1000;    /* the shortest trip is ten minutes */
const LIVE = 3 * 60 * 1000;       /* a rhoom quiet this long is not live */
const FORGET = 10 * 60 * 1000;    /* and this long, it is forgotten */
const MAXLIVE = 500;
/* the beacons are read from labs and pages on other origins too */
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type" };
const cjson = (o, status) => new Response(JSON.stringify(o), {
  status: status || 200, headers: Object.assign({ "content-type": "application/json", "cache-control": "no-store" }, CORS) });
