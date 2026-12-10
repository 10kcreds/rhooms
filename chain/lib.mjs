/* Shared setup for the chain scripts.
   NET=devnet (default) or NET=mainnet. Addresses each script creates are kept in <net>.json beside these files,
   so the next script picks them up. The keypair is read from outside the project (never inside it, never deployed). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { keypairIdentity } from '@metaplex-foundation/umi';
import { mplCore } from '@metaplex-foundation/mpl-core';
import { mplCandyMachine } from '@metaplex-foundation/mpl-core-candy-machine';
import { mplToolbox } from '@metaplex-foundation/mpl-toolbox';
import { base58 } from '@metaplex-foundation/umi/serializers';

export const NET = process.env.NET || 'devnet';
if (!['devnet', 'mainnet'].includes(NET)) throw new Error('NET must be devnet or mainnet');

const RPC = { devnet: process.env.RPC || 'https://api.devnet.solana.com', mainnet: process.env.RPC || '' };
if (!RPC[NET]) throw new Error('mainnet needs RPC=<your paid RPC url>');

/* where each rhoom's name and picture are served from: the live worker */
export const BASE = process.env.BASE || 'https://rhooms.rhooms-server.workers.dev';

/* the rhoom, as it is sold: $1, paid in USDC or in SOL (9 Dec: both, the buyer picks) */
export const PRICE_USD = 1;
export const PRICE_USDC = PRICE_USD;
export const SUPPLY = 10000;
export const USDC_MAINNET = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const KEY = process.env.KEYPAIR || path.join(os.homedir(), '.config/solana', NET === 'devnet' ? 'rhooms-devnet.json' : 'rhooms-mainnet.json');

export function umi() {
  const u = createUmi(RPC[NET], 'confirmed').use(mplCore()).use(mplCandyMachine()).use(mplToolbox());
  const secret = new Uint8Array(JSON.parse(fs.readFileSync(KEY, 'utf8')));
  return u.use(keypairIdentity(u.eddsa.createKeypairFromSecretKey(secret)));
}

const CFG = new URL('./' + NET + '.json', import.meta.url);
export const cfg = () => { try { return JSON.parse(fs.readFileSync(CFG, 'utf8')); } catch (e) { return {}; } };
export const keep = o => { const c = Object.assign(cfg(), o); fs.writeFileSync(CFG, JSON.stringify(c, null, 2) + '\n'); return c; };

export const sig = r => base58.deserialize(r.signature)[0];
export const explorer = (kind, id) => 'https://explorer.solana.com/' + kind + '/' + id + (NET === 'devnet' ? '?cluster=devnet' : '');

export async function solBalance(u) {
  const b = await u.rpc.getBalance(u.identity.publicKey);
  return Number(b.basisPoints) / 1e9;
}
export async function needSol(u, min) {
  const s = await solBalance(u);
  if (s < min) { console.error('this wallet has ' + s + ' SOL, needs at least ' + min + ': ' + u.identity.publicKey); process.exit(1); }
  return s;
}

/* SOL for a dollar amount, at today's price (CoinGecko, no key needed). Rounded up to the next 1000 lamports,
   so the treasury never gets less than the dollar price. */
export async function solPrice() {
  const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd');
  const j = await r.json();
  const usd = j && j.solana && j.solana.usd;
  if (!(usd > 1)) throw new Error('could not read the SOL price: ' + JSON.stringify(j).slice(0, 200));
  return usd;
}
export const lamportsFor = (usd, solUsd) => BigInt(Math.ceil(usd / solUsd * 1e6)) * 1000n;

/* the two ways to pay, as guard groups. Labels are what the mint asks for: "usdc" or "sol".
   gate: one wallet that alone may mint (the locked launch: test with real money first); 06-open.mjs lifts it */
export const payGroups = ({ usdcMint, usdcAta, treasury, lamports, gate }) => {
  const lock = gate ? { addressGate: { __option: 'Some', value: { address: gate } } } : {};
  return [
    { label: 'usdc', guards: { ...lock, tokenPayment: { __option: 'Some', value: { amount: BigInt(PRICE_USDC * 1e6), mint: usdcMint, destinationAta: usdcAta } } } },
    { label: 'sol', guards: { ...lock, solPayment: { __option: 'Some', value: { lamports: { basisPoints: lamports, identifier: 'SOL', decimals: 9 }, destination: treasury } } } }
  ];
};
