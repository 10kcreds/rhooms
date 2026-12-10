/* ============================================================ pay with any token
   A rhoom costs $1 in USDC. Holding something else is fine: Coingecko prices what's in the wallet and checks the
   token in plain words, Jupiter swaps exactly enough of it into 1 USDC, then the ordinary USDC mint takes that dollar.
   Two approvals in the wallet, and the treasury still only ever receives USDC.

   Coingecko is the judge here, not decoration: it decides which tokens can pay (priced, with real liquidity), what
   the buyer is told about each one, and whether Jupiter's price is fair (the swap is refused if it costs more than
   PRICE_GAP over Coingecko's price for the same dollar).
   Needs COINGECKO_KEY (secret) and a mainnet SOLANA_RPC. Mainnet only: there is nothing to swap on devnet. */
import { isWallet } from "./wallet.js";
import { precheck } from "./mint.js";

const CG = "https://pro-api.coingecko.com/api/v3";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const WSOL = "So11111111111111111111111111111111111111112";
const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", TOKEN22 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const PRICE = 1;                 /* dollars: one rhoom */
const ENOUGH = 1.08;             /* a token can pay if the wallet holds this much of it (room for the swap's slippage) */
const PRICE_GAP = 0.06;          /* refuse a swap costing over 6% more than Coingecko's price */
const MAX_IMPACT = 0.03;         /* or moving the market more than 3% */
const MIN_LIQUIDITY = 5000;      /* or trading in pools thinner than this, in dollars */
const FEE_SOL = 0.004;           /* SOL the wallet needs for fees and the new accounts (swap + mint) */

const ajson = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const isMint = isWallet;   /* same shape: a base58 address */
const jup = env => env.JUP_API || "https://lite-api.jup.ag/swap/v1";

async function cg(env, path) {
  const r = await fetch(CG + path, { headers: { "x-cg-pro-api-key": env.COINGECKO_KEY, accept: "application/json" } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("coingecko " + r.status);
  return r.json();
}
async function rpc(env, method, params) {
  const r = await fetch(env.SOLANA_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error("rpc " + method + ": " + JSON.stringify(j.error).slice(0, 160));
  return j.result;
}
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };

/* ---- what a wallet holds, priced: the tokens that could pay for a rhoom, richest first */
async function holdings(env, wallet) {
  const [a, b, sol] = await Promise.all([
    rpc(env, "getTokenAccountsByOwner", [wallet, { programId: TOKEN }, { encoding: "jsonParsed" }]),
    rpc(env, "getTokenAccountsByOwner", [wallet, { programId: TOKEN22 }, { encoding: "jsonParsed" }]),
    rpc(env, "getBalance", [wallet])
  ]);
  const held = new Map();
  for (const acc of [...a.value, ...b.value]) {
    const info = acc.account.data.parsed.info, amt = info.tokenAmount;
    if (info.mint === USDC || info.mint === WSOL || !(num(amt.uiAmountString) > 0)) continue;
    const h = held.get(info.mint) || { mint: info.mint, amount: 0, decimals: amt.decimals };
    h.amount += num(amt.uiAmountString); held.set(info.mint, h);
  }
  const list = [...held.values()].slice(0, 60);
  const priced = [];
  for (let i = 0; i < list.length; i += 30) {           /* Coingecko takes 30 addresses a call */
    const part = list.slice(i, i + 30);
    const j = await cg(env, "/onchain/networks/solana/tokens/multi/" + part.map(t => t.mint).join(","));
    for (const d of (j && j.data) || []) {
      const at = d.attributes, t = held.get(at.address);
      const price = num(at.price_usd); if (!t || !(price > 0)) continue;
      priced.push({ mint: at.address, symbol: at.symbol, name: at.name, image: at.image_url && at.image_url !== "missing.png" ? at.image_url : "",
        amount: t.amount, usd: +(t.amount * price).toFixed(2), liquidity: Math.round(num(at.total_reserve_in_usd)) });
    }
  }
  for (const t of priced) t.enough = t.usd >= PRICE * ENOUGH && t.liquidity >= MIN_LIQUIDITY;
  priced.sort((x, y) => (y.enough - x.enough) || (y.usd - x.usd));   /* the ones that can pay first */
  return { sol: (sol.value || 0) / 1e9, feeOk: (sol.value || 0) / 1e9 >= FEE_SOL, feeSol: FEE_SOL, tokens: priced.filter(t => t.usd >= 0.01).slice(0, 24) };   /* no dust */
}

/* ---- one token, in plain words: Coingecko's facts, then Jupiter's quote held against Coingecko's price */
const CHECKS = new Map();
async function facts(env, mint) {
  const hit = CHECKS.get(mint);
  if (hit && Date.now() - hit.at < 5 * 60000) return hit.v;
  const [info, tok] = await Promise.all([cg(env, "/onchain/networks/solana/tokens/" + mint + "/info"),
    cg(env, "/onchain/networks/solana/tokens/" + mint + "?include=top_pools")]);
  if (!info || !tok) return null;
  const i = info.data.attributes, t = tok.data.attributes;
  const pools = (tok.included || []).map(p => p.attributes);
  const born = pools.map(p => Date.parse(p.pool_created_at)).filter(x => x > 0).sort((a, b) => a - b)[0] || 0;
  const v = { mint, symbol: i.symbol || t.symbol, name: i.name || t.name, decimals: i.decimals ?? t.decimals,
    image: i.image_url && i.image_url !== "missing.png" ? i.image_url : "",
    price: num(t.price_usd), liquidity: Math.round(num(t.total_reserve_in_usd)), volume: Math.round(num(t.volume_usd && t.volume_usd.h24)),
    mintable: i.mint_authority === "yes", freezable: i.freeze_authority === "yes", honeypot: i.is_honeypot,
    top10: i.holders && i.holders.distribution_percentage ? num(i.holders.distribution_percentage.top_10) : null,
    holders: i.holders ? i.holders.count : null, since: born, score: i.gt_score != null ? Math.round(i.gt_score) : null, verified: !!i.gt_verified };
  CHECKS.set(mint, { at: Date.now(), v });
  if (CHECKS.size > 500) CHECKS.delete(CHECKS.keys().next().value);
  return v;
}
/* exactly 1 USDC out; if this token's routes can't do exact-out, a little over 1 USDC in exchange for a fixed amount in */
async function quote(env, f) {
  const base = jup(env) + "/quote?inputMint=" + f.mint + "&outputMint=" + USDC + "&slippageBps=100&restrictIntermediateTokens=true";
  let r = await fetch(base + "&swapMode=ExactOut&amount=" + PRICE * 1e6);
  let q = r.ok ? await r.json() : null;
  if (!q || q.error || !q.inAmount) {
    const amt = Math.ceil(PRICE * 1.03 / f.price * Math.pow(10, f.decimals));
    r = await fetch(base + "&swapMode=ExactIn&amount=" + amt);
    q = r.ok ? await r.json() : null;
    if (!q || q.error || !(num(q.otherAmountThreshold) >= PRICE * 1e6)) return null;
  }
  return q;
}
function verdict(f, q) {
  const notes = [], stop = [];
  if (f.honeypot === "yes") stop.push("Coingecko flags this token as a honeypot");
  if (f.liquidity < MIN_LIQUIDITY) stop.push("too little trading behind it to swap safely");
  if (!q) stop.push("no swap route to USDC right now");
  let pay = null, usd = null, impact = 0;
  if (q) {
    pay = num(q.swapMode === "ExactOut" ? q.otherAmountThreshold : q.inAmount) / Math.pow(10, f.decimals);   /* the most it can cost */
    usd = pay * f.price; impact = num(q.priceImpactPct);
    if (usd > PRICE * (1 + PRICE_GAP)) stop.push("the swap costs " + Math.round((usd / PRICE - 1) * 100) + "% more than Coingecko's price");
    if (impact > MAX_IMPACT) stop.push("this swap would move its price " + (impact * 100).toFixed(1) + "%");
  }
  if (f.mintable) notes.push({ warn: true, text: "its creator can still mint more" });
  else notes.push({ text: "supply is fixed: no one can mint more" });
  if (f.freezable) notes.push({ warn: true, text: "its creator can freeze accounts" });
  else notes.push({ text: "no one can freeze it" });
  if (f.top10 != null) notes.push({ warn: f.top10 > 60, text: "top 10 wallets hold " + Math.round(f.top10) + "%" });
  notes.push({ text: "$" + f.liquidity.toLocaleString("en-US") + " in its pools" });
  if (f.since) notes.push({ text: "trading since " + new Date(f.since).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) });
  return { ok: !stop.length, stop, notes, pay, usd, exact: q ? q.swapMode === "ExactOut" : false };
}

export async function pay(req, env, url) {
  if (!env.COINGECKO_KEY || !env.SOLANA_RPC) return ajson({ error: "paying with other tokens is not switched on here yet" }, 503);
  if ((env.CLUSTER || "devnet") !== "mainnet") return ajson({ error: "paying with other tokens works on mainnet only" }, 503);

  if (url.pathname === "/pay/tokens") {
    const w = url.searchParams.get("wallet");
    if (!isWallet(w)) return ajson({ error: "bad wallet" }, 400);
    try { return ajson(await holdings(env, w)); } catch (e) { console.error("pay tokens:", e && e.message); return ajson({ error: "could not read the wallet, try again" }, 502); }
  }

  if (url.pathname === "/pay/check") {
    const m = url.searchParams.get("mint");
    if (!isMint(m) || m === USDC) return ajson({ error: "bad token" }, 400);
    try {
      const f = await facts(env, m);
      if (!f) return ajson({ ok: false, stop: ["Coingecko has no data on this token"], notes: [] });
      const q = await quote(env, f);
      return ajson({ token: { mint: f.mint, symbol: f.symbol, name: f.name, image: f.image, price: f.price }, ...verdict(f, q) });
    } catch (e) { console.error("pay check:", e && e.message); return ajson({ error: "could not check this token, try again" }, 502); }
  }

  /* the swap itself, quoted fresh and checked again; the page sends the mint after it lands */
  if (url.pathname === "/pay/tx" && req.method === "POST") {
    let b; try { b = await req.json(); } catch (e) { return ajson({ error: "bad request" }, 400); }
    const wallet = b && b.wallet, m = b && b.mint;
    if (!isWallet(wallet) || !isMint(m) || m === USDC) return ajson({ error: "bad request" }, 400);
    try {
      const f = await facts(env, m);
      if (!f) return ajson({ error: "Coingecko has no data on this token" }, 400);
      const q = await quote(env, f), v = verdict(f, q);
      if (!v.ok) return ajson({ error: v.stop[0] }, 409);
      const r = await fetch(jup(env) + "/swap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
        quoteResponse: q, userPublicKey: wallet, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true,
        prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 200000, priorityLevel: "high" } } }) });
      const s = await r.json();
      if (!s.swapTransaction) throw new Error("jupiter swap: " + JSON.stringify(s).slice(0, 200));
      const no = await precheck(env, s.swapTransaction, "the swap", "not enough " + f.symbol + " in this wallet (or sol for fees) for the swap");
      if (no) return ajson({ error: no }, 409);
      return ajson({ tx: s.swapTransaction, cluster: "mainnet", pay: v.pay, usd: v.usd, symbol: f.symbol });
    } catch (e) { console.error("pay tx:", e && e.message); return ajson({ error: "could not prepare the swap, try again" }, 502); }
  }
  return ajson({ error: "not found" }, 404);
}
