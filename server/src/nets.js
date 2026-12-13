/* src/nets.js — Bitcoin and Ethereum beside the Solana pulse (13 Dec 2026): how busy each network is right now,
   against its own last six hours. Read once a minute on the Comms alarm, only while a rhoom is open; no keys.
     bitcoin   the fee to get into the next block (median of mempool.space's first projected block, sat/vB)
     ethereum  the base fee (gwei): Etherscan's gas oracle (ETHERSCAN_KEY, free plan; "Powered by Etherscan.io APIs"),
               or without a key or if it fails, the last five blocks from a public Ethereum node (eth_feeHistory)
   Each keeps its minute readings for six hours in one stored value (not SQL rows: see the 12 Dec rows-read fix).
     v     now;  usual = the median of the six hours;  r = v / usual (Bitcoin's usual floored at 1 sat/vB, so
           1 -> 2 sat/vB on an empty day does not read as a frenzy);  null until there is an hour of readings
     h     the six hours in 5-minute steps, oldest first, for the line in the market report */
const ES = "https://api.etherscan.io/v2/api?chainid=1&module=gastracker&action=gasoracle&apikey=";
const SIX_H = 6 * 3600e3, STEP = 5 * 60e3, MIN_N = 60;
const ETH_RPC = ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com"];

async function btcNow() {
  const r = await fetch("https://mempool.space/api/v1/fees/mempool-blocks", { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error("mempool " + r.status);
  const b = await r.json(), f = b && b[0] && Number(b[0].medianFee);
  if (!isFinite(f) || f <= 0) throw new Error("mempool: no fee");
  return f;
}
async function ethNow(env) {
  let last;
  if (env && env.ETHERSCAN_KEY) {
    try {
      const r = await fetch(ES + encodeURIComponent(env.ETHERSCAN_KEY));
      if (!r.ok) throw new Error("etherscan " + r.status);
      const j = await r.json(), v = Number(j && j.status === "1" && j.result && j.result.suggestBaseFee);
      if (isFinite(v) && v > 0) return { v, src: "etherscan" };
      throw new Error("etherscan: " + String(j && j.message).slice(0, 60));
    } catch (e) { last = e; }
  }
  for (const url of ETH_RPC) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_feeHistory", params: ["0x5", "latest", []] }) });
      if (!r.ok) throw new Error("eth " + r.status);
      const j = await r.json(), fees = ((j && j.result && j.result.baseFeePerGas) || []).map(x => parseInt(x, 16) / 1e9).filter(v => isFinite(v) && v > 0);
      if (!fees.length) throw new Error("eth: no fees");
      return { v: fees.reduce((a, b) => a + b, 0) / fees.length, src: "node" };
    } catch (e) { last = e; }
  }
  throw last;
}

/* one network: add this minute's reading, forget past six hours, and say where it stands */
function sum(rows, now, v, floor) {
  if (v != null) rows.push([now, v]);
  while (rows.length && rows[0][0] < now - SIX_H) rows.shift();
  if (!rows.length) return null;
  const last = rows[rows.length - 1];
  if (now - last[0] > 15 * 60e3) return null;   /* nothing fresh for a quarter of an hour: say nothing */
  const sorted = rows.map(x => x[1]).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)];
  const usual = Math.max(floor, med), h = [];
  const b = new Map();
  for (const [t, x] of rows) { const k = Math.floor(t / STEP), o = b.get(k) || [0, 0]; o[0] += x; o[1]++; b.set(k, o); }
  for (const k of [...b.keys()].sort((a, c) => a - c)) { const o = b.get(k); h.push(Number((o[0] / o[1]).toPrecision(4))); }
  return { v: Number(last[1].toPrecision(4)), usual: Number(usual.toPrecision(4)), r: rows.length >= MIN_N ? Math.round(last[1] / usual * 1000) / 1000 : null, n: rows.length, h };
}

/* a new Bitcoin block (13 Dec): the tip's height each minute (a few bytes); when it moves, the newest block's
   transactions and miner (one larger call, about every ten minutes). The first reading only learns the tip. */
async function btcBlock(st) {
  const r = await fetch("https://mempool.space/api/blocks/tip/height");
  if (!r.ok) throw new Error("tip " + r.status);
  const h = parseInt(await r.text(), 10);
  if (!isFinite(h) || h <= 0) return null;
  const was = st.tip || 0; st.tip = Math.max(was, h);
  if (!was || h <= was) return null;
  let n = 0, pool = "", at = Date.now();
  try {
    const b = await (await fetch("https://mempool.space/api/v1/blocks/" + h)).json();
    const x = Array.isArray(b) && b.find(y => y.height === h);
    if (x) { n = x.tx_count || 0; pool = (x.extras && x.extras.pool && x.extras.pool.name) || ""; at = (x.timestamp || 0) * 1000 || at; }
  } catch (e) {}
  return { h, n, pool, at, missed: Math.max(0, h - was - 1) };
}

export async function readNets(st, env) {
  st.btc = st.btc || []; st.eth = st.eth || [];
  const now = Date.now();
  const [b, e] = await Promise.all([btcNow().catch(err => (console.error("nets btc:", err && err.message), null)),
                                    ethNow(env).catch(err => (console.error("nets eth:", err && err.message), null))]);
  let block = null;
  try { block = await btcBlock(st); } catch (err) { console.error("nets block:", err && err.message); }
  if (e) st.esrc = e.src;
  const eth = sum(st.eth, now, e ? e.v : null, 0);
  if (eth) eth.src = st.esrc || "node";
  return { at: now, btc: sum(st.btc, now, b, 1), eth, block };
}

/* where they stand from what is stored, without a new reading (a rhoom joining while this object has just woken) */
export function netsView(st) {
  const now = Date.now();
  const eth = sum((st.eth || []).slice(), now, null, 0);
  if (eth) eth.src = st.esrc || "node";
  return { at: now, btc: sum((st.btc || []).slice(), now, null, 1), eth };
}
