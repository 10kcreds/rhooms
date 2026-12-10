/* ============================================================ minting (Solana)
   The page never holds Solana code or the RPC key: it asks here for a mint transaction, the buyer's wallet
   approves and sends it, and the page asks here whether it landed. $1, in USDC or SOL (the mint's two guard groups).
   The new rhoom's own key is made here, signs its part, and is thrown away: it is only needed at creation.
   Needs SOLANA_RPC (secret) and the vars CLUSTER, MACHINE, COLLECTION, TREASURY, USDC_MINT (chain/<net>.json has them). */
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { createNoopSigner, generateSigner, publicKey, some, transactionBuilder } from "@metaplex-foundation/umi";
import { mplCandyMachine, mintV1, fetchCandyMachine, fetchCandyGuard, findCandyGuardPda } from "@metaplex-foundation/mpl-core-candy-machine";
import { setComputeUnitLimit, setComputeUnitPrice, findAssociatedTokenPda } from "@metaplex-foundation/mpl-toolbox";
import { isWallet } from "./wallet.js";

const ajson = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const ready = env => !!(env.SOLANA_RPC && env.MACHINE && env.COLLECTION && env.TREASURY && env.USDC_MINT);

let U = null, Uurl = "";
function umi(env) {
  if (!U || Uurl !== env.SOLANA_RPC) { U = createUmi(env.SOLANA_RPC, "confirmed").use(mplCandyMachine()); Uurl = env.SOLANA_RPC; }
  return U;
}

/* what the mint asks, and how many are left: read from the chain, kept for 30 s */
let INFO = null;
async function info(env) {
  if (INFO && Date.now() - INFO.at < 30000) return INFO.v;
  const u = umi(env), machine = publicKey(env.MACHINE);
  const [cm, g] = await Promise.all([fetchCandyMachine(u, machine), fetchCandyGuard(u, findCandyGuardPda(u, { base: machine }))]);
  const solG = g.groups.find(x => x.label === "sol"), usdcG = g.groups.find(x => x.label === "usdc");
  const minted = Number(cm.itemsRedeemed), of = Number(cm.data.itemsAvailable);
  const gate = usdcG && usdcG.guards.addressGate && usdcG.guards.addressGate.__option === "Some" ? usdcG.guards.addressGate.value.address.toString() : "";
  /* the per-wallet limit lives in the guard's defaults (shared by every group: one id may not repeat across groups) */
  const some = x => x && x.__option === "Some" ? x.value : null;
  const lim = some(g.guards.mintLimit) || (usdcG && some(usdcG.guards.mintLimit));
  const v = { open: minted < of, lockedTo: gate, perWallet: lim ? lim.limit : 0, limitId: lim ? lim.id : 0, cluster: env.CLUSTER || "devnet", minted, of,   /* lockedTo: the locked launch, one wallet only */
    usdc: usdcG ? Number(usdcG.guards.tokenPayment.value.amount) / 1e6 : null,
    sol: solG ? Number(solG.guards.solPayment.value.lamports.basisPoints) / 1e9 : null };
  INFO = { at: Date.now(), v };
  return v;
}

/* run a transaction against the chain before the wallet sees it (free, moves nothing); "" if it would land,
   otherwise why not, in plain words. So a wallet without the money is told so, instead of being asked to sign */
const GUARD_SAYS = { 6018: "this wallet needs more sol for the mint", 6020: "this wallet needs 1 usdc for the mint",
  6029: "one rhoom per wallet, and this wallet has its rhoom", 6033: "minting isn't open to this wallet yet", 6024: "minting has closed" };
export async function precheck(env, b64, what, poor) {
  try {
    const r = await fetch(env.SOLANA_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "simulateTransaction", params: [b64, { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true }] }) });
    const v = ((await r.json()).result || {}).value;
    if (!v || !v.err) return "";
    const e = JSON.stringify(v.err), logs = (v.logs || []).join(" ");
    const code = /"Custom":(\d+)/.exec(e);
    if (code && GUARD_SAYS[code[1]]) return GUARD_SAYS[code[1]];
    if (/AccountNotFound|InvalidAccountForFee|InsufficientFundsForFee|insufficient lamports|InsufficientFundsForRent/i.test(e + " " + logs))
      return "this wallet needs a little sol for network fees (about 0.004)";
    if (poor) return poor;
    if (/insufficient funds/i.test(logs)) return "not enough in this wallet for " + what;
    console.error("precheck", what, e.slice(0, 200));
    return what + " would not go through right now";
  } catch (e) { return ""; }        /* can't check: let the wallet's own check decide */
}

export async function mint(req, env, url) {
  if (!ready(env)) return ajson({ open: false, error: "minting is not open here yet" }, url.pathname === "/mint/info" ? 200 : 503);

  if (url.pathname === "/mint/info") {
    try { return ajson(await info(env)); } catch (e) { console.error("mint info:", e && e.message); return ajson({ open: false, error: "could not reach the chain" }, 502); }
  }

  /* the transaction for one rhoom, for this wallet to approve: paid in usdc or sol */
  if (url.pathname === "/mint/tx" && req.method === "POST") {
    let b; try { b = await req.json(); } catch (e) { return ajson({ error: "bad request" }, 400); }
    const wallet = b && b.wallet, pay = b && b.pay;
    if (!isWallet(wallet) || (pay !== "usdc" && pay !== "sol")) return ajson({ error: "bad request" }, 400);
    try {
      const u = umi(env), buyer = createNoopSigner(publicKey(wallet)), asset = generateSigner(u);
      const treasury = publicKey(env.TREASURY), usdc = publicKey(env.USDC_MINT);
      const mintArgs = pay === "sol" ? { solPayment: some({ destination: treasury }) }
        : { tokenPayment: some({ mint: usdc, destinationAta: findAssociatedTokenPda(u, { mint: usdc, owner: treasury })[0] }) };
      const i = await info(env);                                   /* one per wallet, once the mint is open */
      if (i.perWallet) mintArgs.mintLimit = some({ id: i.limitId });
      const built = await transactionBuilder()
        .add(setComputeUnitLimit(u, { units: 600_000 }))
        .add(setComputeUnitPrice(u, { microLamports: 20_000 }))
        .add(mintV1(u, { candyMachine: publicKey(env.MACHINE), collection: publicKey(env.COLLECTION), asset,
          minter: buyer, payer: buyer, group: some(pay), mintArgs }))
        .setFeePayer(buyer)
        .setLatestBlockhash(u);
      const tx = await built.buildAndSign(u);       /* only the new rhoom's key really signs; the buyer's wallet signs next */
      const bytes = u.transactions.serialize(tx);
      let s = ""; bytes.forEach(x => { s += String.fromCharCode(x); });
      const no = await precheck(env, btoa(s), "the mint");
      if (no) return ajson({ error: no }, 409);
      return ajson({ tx: btoa(s), asset: asset.publicKey.toString(), cluster: env.CLUSTER || "devnet" });
    } catch (e) { console.error("mint tx:", e && e.message); return ajson({ error: "could not prepare the mint, try again" }, 502); }
  }

  /* did it land: pending, done, or failed (with the chain's reason) */
  if (url.pathname === "/mint/check") {
    const sig = url.searchParams.get("sig");
    if (!sig || !/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig)) return ajson({ error: "bad request" }, 400);
    try {
      const r = await fetch(env.SOLANA_RPC, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSignatureStatuses", params: [[sig], { searchTransactionHistory: true }] }) });
      const st = ((await r.json()).result || {}).value || [];
      const s = st[0];
      if (!s) return ajson({ state: "pending" });
      if (s.err) return ajson({ state: "failed", err: s.err });
      if (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized") { INFO = null; return ajson({ state: "done" }); }
      return ajson({ state: "seen" });              /* on chain, not yet confirmed */
    } catch (e) { return ajson({ state: "pending" }); }
  }
  return ajson({ error: "not found" }, 404);
}
