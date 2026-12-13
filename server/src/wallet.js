
/* ============================================================ wallets (Solana)
   Sign-in costs nothing: the wallet signs a short message, the worker checks the signature, then asks the
   chain which rhooms that wallet holds. It answers with a pass (signed by the worker, 30 days) that the room
   keeps and shows comms, so a rhoom holder can talk. No passwords, no accounts, nothing stored here.
   Needs AUTH_SECRET and SOLANA_RPC (secrets; .dev.vars locally) and COLLECTION (a var). */
const PASS_DAYS = 30, NONCE_MIN = 10;
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function b58(s) {
  let n = 0n; for (const ch of s) { const i = B58.indexOf(ch); if (i < 0) throw new Error("bad base58"); n = n * 58n + BigInt(i); }
  const out = []; while (n > 0n) { out.unshift(Number(n & 255n)); n >>= 8n; }
  for (const ch of s) { if (ch !== "1") break; out.unshift(0); }
  return new Uint8Array(out);
}
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
export const isWallet = w => typeof w === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w);
const hkey = (env, use) => crypto.subtle.importKey("raw", new TextEncoder().encode(env.AUTH_SECRET), { name: "HMAC", hash: "SHA-256" }, false, [use]);
async function hmac(env, text) {
  return b64u(await crypto.subtle.sign("HMAC", await hkey(env, "sign"), new TextEncoder().encode(text)));
}
/* 13 Dec audit: the sign-in code is made from its own labelled text ("nonce|..."), so it can never stand in for a
   pass's signature, and both are checked in constant time (the platform's own HMAC verify), not with !== */
const NONCE = "nonce|";
async function codeOk(env, text, code) {
  const full = await hmac(env, NONCE + text), a = new TextEncoder().encode(full.slice(0, 22)), b = new TextEncoder().encode(String(code));
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
/* the pass: who, how many rhooms they held when it was made, until when; signed */
export async function readPass(env, pass) {
  if (!env.AUTH_SECRET || typeof pass !== "string" || pass.length > 600) return null;
  const [body, mac] = pass.split(".");
  if (!body || !mac) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await hkey(env, "verify"), unb64(mac), new TextEncoder().encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64(body))); return p.exp > Date.now() ? p : null;
  } catch (e) { return null; }
}
/* the rhooms a wallet holds, from the RPC's asset index (DAS searchAssets: Helius and most paid RPCs have it).
   The free public RPCs refuse calls from Cloudflare, so SOLANA_RPC is a provider URL with its key: a secret */
export async function rhoomsOf(env, wallet) {
  if (!env.COLLECTION) return [];
  const r = await fetch(env.SOLANA_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
    jsonrpc: "2.0", id: 1, method: "searchAssets",
    params: { ownerAddress: wallet, grouping: ["collection", env.COLLECTION], burnt: false, page: 1, limit: 100 }
  }) });
  const j = await r.json();
  if (!j.result || !Array.isArray(j.result.items)) throw new Error("rpc: " + JSON.stringify(j.error || j).slice(0, 200));
  return j.result.items.map(a => {
    const name = String((a.content && a.content.metadata && a.content.metadata.name) || "");
    const m = /#(\d+)/.exec(name);
    return { asset: a.id, name, n: m ? +m[1] : 0 };
  }).sort((a, b) => a.n - b.n);
}
const ajson = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/* look the wallet up and hand over a fresh pass */
async function passFor(env, wallet) {
  let rhooms;
  try { rhooms = await rhoomsOf(env, wallet); } catch (e) { console.error("rhoom lookup:", e && e.message); return ajson({ error: "could not reach the chain, try again" }, 502); }
  const body = b64u(new TextEncoder().encode(JSON.stringify({ w: wallet, n: rhooms.length, exp: Date.now() + PASS_DAYS * 864e5 })));
  return ajson({ wallet, rhooms, pass: body + "." + await hmac(env, body) });
}

export async function auth(req, env, url) {
  if (!env.AUTH_SECRET || !env.SOLANA_RPC) return ajson({ error: "wallets are not switched on here yet" }, 503);
  /* 1. the message to sign: says what it is, who, and a one-off code that expires */
  if (url.pathname === "/auth/nonce") {
    const w = url.searchParams.get("wallet");
    if (!isWallet(w)) return ajson({ error: "bad wallet" }, 400);
    const at = new Date().toISOString(), body = w + "|" + at;
    const msg = "rhooms · sign in\n\nThis proves you hold this wallet. It costs nothing and moves nothing.\n\nwallet: " + w +
      "\nissued: " + at + "\ncode: " + (await hmac(env, NONCE + body)).slice(0, 22);
    return ajson({ msg });
  }
  /* 2. the signed message back: check it, look the wallet up, hand over a pass */
  if (url.pathname === "/auth/verify" && req.method === "POST") {
    let b; try { b = await req.json(); } catch (e) { return ajson({ error: "bad request" }, 400); }
    const { wallet, msg, sig } = b || {};
    if (!isWallet(wallet) || typeof msg !== "string" || msg.length > 400 || typeof sig !== "string") return ajson({ error: "bad request" }, 400);
    const m = /\nwallet: (\S+)\nissued: (\S+)\ncode: (\S+)$/.exec(msg);
    if (!m || m[1] !== wallet || !(await codeOk(env, wallet + "|" + m[2], m[3]))) return ajson({ error: "that message was not from here" }, 400);
    if (Date.now() - Date.parse(m[2]) > NONCE_MIN * 60000) return ajson({ error: "that took too long, try again" }, 400);
    try {
      const key = await crypto.subtle.importKey("raw", b58(wallet), { name: "Ed25519" }, false, ["verify"]);
      const ok = await crypto.subtle.verify("Ed25519", key, unb64(sig), new TextEncoder().encode(msg));
      if (!ok) return ajson({ error: "the signature does not match" }, 401);
    } catch (e) { return ajson({ error: "could not check the signature" }, 400); }
    return passFor(env, wallet);
  }
  /* 3. after a mint: the pass already proves the wallet, so look it up again without another signature */
  if (url.pathname === "/auth/refresh" && req.method === "POST") {
    let b; try { b = await req.json(); } catch (e) { return ajson({ error: "bad request" }, 400); }
    const p = await readPass(env, b && b.pass);
    if (!p || !isWallet(p.w)) return ajson({ error: "sign in again" }, 401);
    return passFor(env, p.w);
  }
  return ajson({ error: "not found" }, 404);
}

/* ============================================================ each rhoom's details
   What wallets and marketplaces show: a name, a line, a picture. Served here, not stored on chain, so a rhoom's
   look can follow the rhoom. For now the picture is drawn from its number; later from its own colour and name. */
const rhoomHue = n => Math.round((n * 137.508) % 360);
function rhoomSvg(n) {
  const h = rhoomHue(n), c = "hsl(" + h + " 100% 61%)";
  const pts = [...Array(8)].map((_, i) => { const a = (i + 0.5) / 8 * Math.PI * 2; return [200 + Math.cos(a) * 92, 222 + Math.sin(a) * 40]; });
  const ring = pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
  const top = pts.map(p => p[0].toFixed(1) + "," + (p[1] - 92).toFixed(1)).join(" ");
  const posts = pts.filter((p, i) => i < 5 || i > 6).map(p => '<line x1="' + p[0].toFixed(1) + '" y1="' + p[1].toFixed(1) + '" x2="' + p[0].toFixed(1) + '" y2="' + (p[1] - 92).toFixed(1) + '"/>').join("");
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g"><stop offset="0" stop-color="' + c + '" stop-opacity=".55"/>' +
    '<stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient></defs><rect width="400" height="400" fill="#04050A"/>' +
    '<circle cx="200" cy="190" r="170" fill="url(#g)"/><g fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linejoin="round">' +
    '<polygon points="' + ring + '" fill="' + c + '" fill-opacity=".14"/>' + posts + '<polygon points="' + top + '" stroke-opacity=".45"/></g>' +
    '<ellipse cx="200" cy="216" rx="22" ry="9" fill="#E9EFF7" fill-opacity=".85"/>' +
    '<text x="200" y="360" text-anchor="middle" font-family="monospace" font-size="18" letter-spacing="4" fill="#E9EFF7">RHOOM #' + n + '</text></svg>';
}
/* a rhoom's journey, as its owner's room last saved it (see /save): shown as traits, so the rhoom carries it */
function traits(sum) {
  if (!sum) return [];
  return [["focus hours", sum.h], ["light-years", sum.ly], ["worlds visited", sum.worlds], ["titans reached", sum.titans], ["titans discovered", sum.found]]
    .filter(([, v]) => typeof v === "number" && isFinite(v)).map(([trait_type, value]) => ({ trait_type, value }));
}
export function details(url, sum) {
  const base = url.origin;
  if (url.pathname === "/collection.json") return ajson({ name: "rhooms", symbol: "RHOOM",
    description: "A rhoom is a small lit room drifting in space: a focus timer you travel in. 10,000 of them.",
    image: base + "/rhoom/0.svg", external_url: base });
  const m = /^\/rhoom\/(\d{1,5})\.(json|svg)$/.exec(url.pathname);
  if (!m || +m[1] > 10000) return null;
  const n = +m[1];
  if (m[2] === "svg") return new Response(rhoomSvg(n), { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=3600" } });
  return ajson({ name: "rhoom #" + n, symbol: "RHOOM", description: "A rhoom: a small lit room drifting in space, and a focus timer you travel in.",
    image: base + "/rhoom/" + n + ".svg", external_url: base,
    attributes: [{ trait_type: "number", value: n }, ...traits(sum)],
    properties: { files: [{ uri: base + "/rhoom/" + n + ".svg", type: "image/svg+xml" }], category: "image" } });
}
