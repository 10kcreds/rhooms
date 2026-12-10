/* Mint one rhoom from this wallet, paying the $1, then read it back: a full check of the machine.
   node 04-mint.mjs        pays in USDC
   node 04-mint.mjs sol    pays in SOL */
import { generateSigner, publicKey, some, transactionBuilder } from '@metaplex-foundation/umi';
import { mintV1, fetchCandyMachine } from '@metaplex-foundation/mpl-core-candy-machine';
import { fetchAsset } from '@metaplex-foundation/mpl-core';
import { setComputeUnitLimit } from '@metaplex-foundation/mpl-toolbox';
import { umi, cfg, sig, explorer, needSol } from './lib.mjs';

const u = umi();
await needSol(u, 0.01);
const c = cfg();
if (!c.machine) { console.error('make the candy machine first: node 03-machine.mjs'); process.exit(1); }
const cm = await fetchCandyMachine(u, publicKey(c.machine));
const asset = generateSigner(u);
const pay = process.argv[2] === 'sol' ? 'sol' : 'usdc';
const mintArgs = pay === 'sol' ? { solPayment: some({ destination: publicKey(c.treasury) }) }
  : { tokenPayment: some({ mint: publicKey(c.usdcMint || c.usdc), destinationAta: publicKey(c.treasuryAta) }) };
const r = await transactionBuilder()
  .add(setComputeUnitLimit(u, { units: 800_000 }))
  .add(mintV1(u, { candyMachine: cm.publicKey, asset, collection: cm.collectionMint,
    group: some(pay), mintArgs }))
  .sendAndConfirm(u);
const a = await fetchAsset(u, asset.publicKey);
console.log('minted', a.name, 'paid in', pay, a.publicKey.toString(), '\n  details at', a.uri, '\n  owner', a.owner.toString(), '\n ', explorer('tx', sig(r)));
