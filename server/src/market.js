/* ============================================================ market pings and cascades (10 Dec 2026)
   Big trades in BTC, ETH and SOL, and liquidation cascades, read from CoinGecko and sent to every open rhoom.
   Comms (the one object every open rhoom is connected to) calls readMarket() once a minute while anyone is online,
   so CoinGecko is asked from one place only, however many rhooms are open; with nobody online, nothing is asked.

   Trades: CoinGecko's on-chain trades (/onchain/.../trades), only those over each coin's floor:
     SOL  the main SOL/USDC pool on Solana                      $20k and up
     ETH  WETH, in every pool on Ethereum                       $100k and up (most bigger ones are bots, filtered out below)
     BTC  WBTC and cbBTC, in every pool on Ethereum             $100k and up
   Which way a trade went is worked out here, from which token went in and which came out (CoinGecko's own
   buy/sell is about the pool's first token, which for ETH and BTC is often not the coin). Bots are filtered:
   a transaction that buys and sells the coin in the same breath (a route through it, an arbitrage) is not a
   trade in it, and a buy and a sell of the same size a moment apart (a sandwich, a round trip) cancel out.

   Cascades: /derivatives/underlyings, per coin: open interest (every leveraged futures position open, in dollars)
   and its change over the last hour. Liquidations force positions shut, so open interest falls fast while the price
   runs. Open interest is in dollars, so a falling price alone shrinks it with nobody closing anything (14 Dec: an ETH
   drop of 3.2% read as a -1.9% "cascade" while positions had grown 1.3%). So the price is taken out first: open
   interest in coins (positions) = (1 + its dollar change) / (1 + the price change) - 1. A cascade is a coin whose
   positions have fallen 1.5% or more in the hour while its price moved 1% or more the same hour: price down, longs
   closing fast; price up, shorts. Then that coin rests 3 hours.

   Budget, every minute: 4 trade calls + 1 derivatives call = 5 credits a minute, ~223k a month at most
   (only while someone is online). On CoinGecko's free Demo plan: raise EVERY_MS to 30 minutes and keep one source. */
const CG = "https://pro-api.coingecko.com/api/v3";
export const EVERY_MS = 60 * 1000;
const WINDOW_MS = 5 * 60 * 1000;       /* a trade older than this when first seen is history, not news: not sent */
const PAIR_MS = 90 * 1000, PAIR_TOL = 0.03;
const OI_DROP = -1.5, PX_MOVE = 1.0, REST_MS = 3 * 3600 * 1000;

const SOL_MINT = "So11111111111111111111111111111111111111112";
const ETH_ = "https://pro-api.coingecko.com/api/v3/onchain/networks/eth/tokens/";
export const SOURCES = [
  { sym: "SOL", token: SOL_MINT, min: 20000,
    url: CG + "/onchain/networks/solana/pools/Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE/trades" },
  { sym: "ETH", token: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", min: 100000, url: ETH_ + "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2/trades" },
  { sym: "BTC", token: "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599", min: 100000, url: ETH_ + "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599/trades" },
  { sym: "BTC", token: "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf", min: 100000, url: ETH_ + "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf/trades" }
];
const UNDER = { bitcoin: "BTC", ethereum: "ETH", solana: "SOL" };

const get = (env, url) => fetch(url, { headers: { "x-cg-pro-api-key": env.COINGECKO_KEY, accept: "application/json" } })
  .then(r => { if (!r.ok) throw new Error("coingecko " + r.status); return r.json(); });
const same = (a, b, sol) => sol ? a === b : String(a || "").toLowerCase() === b;

/* one source's answer, as trades in the coin: which way, how big, when */
export function parse(src, body) {
  const sol = src.sym === "SOL", out = [];
  for (const x of (body && body.data) || []) {
    const a = x.attributes || {}; if (a.is_anomalous) continue;
    const buy = same(a.to_token_address, src.token, sol), sell = same(a.from_token_address, src.token, sol);
    if (buy === sell) continue;                                   /* not this coin either way, or both */
    const usd = Number(a.volume_in_usd), at = Date.parse(a.block_timestamp);
    if (!(usd > 0) || !isFinite(at)) continue;
    out.push({ tx: a.tx_hash || "", sym: src.sym, side: buy ? "buy" : "sell", usd, at, min: src.min });
  }
  return out;
}

/* the bot filter, over one coin's trades */
export function clean(list) {
  /* one transaction: its buys and sells of the coin net out; what is left (if anything) is the trade */
  const byTx = new Map();
  for (const t of list) { const k = t.sym + "|" + t.tx; (byTx.get(k) || byTx.set(k, []).get(k)).push(t); }
  const net = [];
  for (const group of byTx.values()) {
    if (group.length === 1) { net.push(group[0]); continue; }
    let s = 0, g = 0; group.forEach(t => { s += t.side === "buy" ? t.usd : -t.usd; g += t.usd; });
    if (Math.abs(s) < 0.15 * g) continue;                          /* bought and sold in one go: a route or an arbitrage */
    const f = group[0]; net.push({ ...f, side: s > 0 ? "buy" : "sell", usd: Math.abs(s), at: Math.min(...group.map(t => t.at)) });
  }
  /* a buy and a sell of the same size a moment apart, in separate transactions: a sandwich or a round trip */
  net.sort((a, b) => a.at - b.at);
  const gone = new Set();
  for (let i = 0; i < net.length; i++) {
    if (gone.has(i)) continue;
    for (let j = i + 1; j < net.length && net[j].at - net[i].at <= PAIR_MS; j++) {
      if (gone.has(j) || net[j].sym !== net[i].sym || net[j].side === net[i].side) continue;
      if (Math.abs(net[j].usd - net[i].usd) <= PAIR_TOL * Math.max(net[i].usd, net[j].usd)) { gone.add(i); gone.add(j); break; }
    }
  }
  return net.filter((t, i) => !gone.has(i) && t.usd >= t.min);
}

/* the price a coin had about an hour ago, from the minute readings kept (null until there is most of an hour) */
function hourAgo(hist, now) {
  if (!hist || !hist.length || now - hist[0][0] < 50 * 60 * 1000) return null;
  let best = hist[0];
  for (const h of hist) { if (Math.abs(h[0] - (now - 3600e3)) < Math.abs(best[0] - (now - 3600e3))) best = h; }
  return best[1];
}

/* one minute's read. st is what Comms keeps between reads: seen trade ids, each coin's minute prices, cascade rests.
   wxCoins (optional): the conditions reading's per-coin hour change, used until there is an hour of minute prices.
   Returns { trades, cascade, rows } and updates st in place. */
export async function readMarket(env, st, wxCoins) {
  const now = Date.now();
  st.seen = st.seen || []; st.px = st.px || {}; st.rest = st.rest || {};
  /* MARKET_FLOOR_SCALE: for testing only (wrangler dev --var MARKET_FLOOR_SCALE:0.05), lowers every floor so trades come often */
  const k = Number(env.MARKET_FLOOR_SCALE) > 0 ? Number(env.MARKET_FLOOR_SCALE) : 1;
  const [sets, under] = await Promise.all([
    Promise.all(SOURCES.map(s => ({ ...s, min: Math.round(s.min * k) })).map(s => get(env, s.url + "?trade_volume_in_usd_greater_than=" + s.min).then(b => parse(s, b)).catch(e => { console.error("market " + s.sym + ":", e.message); return []; }))),
    get(env, CG + "/derivatives/underlyings").catch(e => { console.error("market derivatives:", e.message); return null; })
  ]);

  /* trades: cleaned per coin, only ones not sent before and still fresh. What was sent is remembered as [key, when]
     for a little longer than the window, so the memory stays small. The very first read only learns what is there */
  const first = !st.started; st.started = true;
  st.seen = st.seen.filter(k => now - k[1] <= WINDOW_MS * 2);
  const seen = new Set(st.seen.map(k => k[0])), fresh = [];
  for (const sym of ["SOL", "ETH", "BTC"]) {
    for (const t of clean(sets.flat().filter(t => t.sym === sym))) {
      if (now - t.at > WINDOW_MS) continue;
      const key = t.sym + t.side + t.at + ":" + Math.round(t.usd);
      if (seen.has(key)) continue; seen.add(key); st.seen.push([key, t.at]);
      if (!first) fresh.push({ sym: t.sym, side: t.side, usd: Math.round(t.usd), at: t.at });
    }
  }
  fresh.sort((a, b) => a.at - b.at);

  /* cascades */
  let cascade = null; const rows = [];
  for (const r of Array.isArray(under) ? under : []) {
    const sym = UNDER[r.id]; if (!sym) continue;
    const price = Number(r.current_price), oi1h = Number(r.open_interest_change_percentage_1h);
    if (!(price > 0)) continue;
    const h = st.px[sym] = (st.px[sym] || []).filter(p => now - p[0] <= 65 * 60 * 1000); h.push([now, price]);
    rows.push({ sym, price, oi: Number(r.open_interest) || 0, oi1h: isFinite(oi1h) ? oi1h : null });
    const back = hourAgo(h, now);
    let move = back ? (price / back - 1) * 100 : null;
    if (move == null && wxCoins) { const c = wxCoins.find(c => c.sym === sym); if (c && isFinite(c.h1)) move = c.h1; }
    if (move == null || !isFinite(oi1h)) continue;
    /* positions: open interest in coins, the price's own effect on the dollar figure taken out */
    const pos = ((1 + oi1h / 100) / (1 + move / 100) - 1) * 100;
    if (pos <= OI_DROP && Math.abs(move) >= PX_MOVE && now - (st.rest[sym] || 0) >= REST_MS && !cascade) {
      st.rest[sym] = now;
      /* the dollars closed: the coins that left positions in the hour, at today's price. Positions now are worth oiNow,
         and fell pos%: closed = now * -pos / (100 + pos) */
      const oiNow = Number(r.open_interest) || 0, usd = oiNow > 0 ? Math.round(oiNow * -pos / (100 + pos)) : 0;
      cascade = { sym, side: move < 0 ? "sell" : "buy", oi: Math.round(pos * 10) / 10, oiUsd: Math.round(oi1h * 10) / 10, move: Math.round(move * 10) / 10, usd, at: now };
    }
  }
  return { trades: fresh, cascade, rows };
}

/* 15 Dec: open interest alone, for when no rhoom is open. The minute's full read (trades, cascades) pauses then, which
   left the open interest log with hours of gaps; this one call every 5 minutes keeps the market report's day whole.
   Rows as readMarket gives them: { sym, price, oi, oi1h } */
export async function readOI(env) {
  const under = await get(env, CG + "/derivatives/underlyings");
  const rows = [];
  for (const r of Array.isArray(under) ? under : []) {
    const sym = UNDER[r.id]; if (!sym) continue;
    const price = Number(r.current_price), oi1h = Number(r.open_interest_change_percentage_1h);
    if (!(price > 0)) continue;
    rows.push({ sym, price, oi: Number(r.open_interest) || 0, oi1h: isFinite(oi1h) ? oi1h : null });
  }
  return rows;
}
