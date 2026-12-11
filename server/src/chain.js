/* src/chain.js — the Solana pulse (11 Dec 2026): how busy the chain is right now, against its own last six hours.
   One call a minute on the Comms alarm (the market's), only while a rhoom is open, sent to every rhoom:
   getRecentPerformanceSamples gives Solana's own minute-by-minute counts. User transactions only: votes left out.
     now   = the last 10 minutes' average, so one noisy minute moves nothing
     usual = the median of the last 6 hours, so it follows the time of day and Solana's growth by itself
     r     = now / usual: 1 is an ordinary hour; the room starts its waves of light from 1.3
     h     = the six hours in 5-minute steps, oldest first (72 numbers), for the line in the conditions report
   Standard RPC call (1 credit on Helius): ~43k a month at most, one read for every rhoom. Needs SOLANA_RPC. */
export const CHAIN_SAMPLES = 360;   /* minutes: six hours */
const NOW_MIN = 10;

export async function readChain(env) {
  const res = await fetch(env.SOLANA_RPC, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getRecentPerformanceSamples", params: [CHAIN_SAMPLES] })
  });
  if (!res.ok) throw new Error("rpc " + res.status);
  const j = await res.json();
  const rows = (j && j.result) || [];
  /* newest first; a sample is usually 60 s */
  const tps = rows.map(x => {
    const n = typeof x.numNonVoteTransactions === "number" ? x.numNonVoteTransactions : x.numTransactions;
    return n / (x.samplePeriodSecs || 60);
  }).filter(v => isFinite(v) && v > 0);
  if (tps.length < 60) return null;   /* under an hour of samples: not enough to call anything usual */
  const recent = tps.slice(0, NOW_MIN), now = recent.reduce((a, b) => a + b, 0) / recent.length;
  const sorted = tps.slice().sort((a, b) => a - b), usual = sorted[Math.floor(sorted.length / 2)];
  const h = [];
  for (let i = 0; i + 5 <= tps.length; i += 5) h.push(Math.round(tps.slice(i, i + 5).reduce((a, b) => a + b, 0) / 5));
  h.reverse();
  return { tps: Math.round(now), usual: Math.round(usual), r: Math.round(now / usual * 1000) / 1000, h, n: tps.length, at: Date.now() };
}
