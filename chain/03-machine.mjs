/* The mint: a Core Candy Machine with 10,000 rhooms at $1, paid straight into the treasury in USDC or SOL
   (two guard groups, "usdc" and "sol"; the SOL amount is set from today's price, 05-price.mjs keeps it there).
   No config lines to upload: every rhoom shares one pattern, "rhoom #N" and <BASE>/rhoom/N.json, so the
   worker serves each one's details and they can change as the rhoom does.
   TREASURY=<wallet> sends the money elsewhere (on mainnet it must: a wallet the owner controls, not this one).
   LOCK=<wallet> lets only that wallet mint until 06-open.mjs (on mainnet it defaults to TREASURY; OPEN=1 skips it). */
import { generateSigner, publicKey, some, none } from '@metaplex-foundation/umi';
import { create } from '@metaplex-foundation/mpl-core-candy-machine';
import { createTokenIfMissing, findAssociatedTokenPda } from '@metaplex-foundation/mpl-toolbox';
import { umi, NET, cfg, keep, sig, explorer, needSol, BASE, PRICE_USD, SUPPLY, USDC_MAINNET, solPrice, lamportsFor, payGroups } from './lib.mjs';

const u = umi();
await needSol(u, 0.008);   /* real rent (Dec 2026): machine + guard + treasury USDC account ≈ 0.004 SOL */
const c = cfg();
if (!c.collection) { console.error('make the collection first: node 02-collection.mjs'); process.exit(1); }
if (c.machine) { console.log('the candy machine already exists:', c.machine); process.exit(0); }
const usdc = NET === 'mainnet' ? USDC_MAINNET : c.usdc;
if (!usdc) { console.error('make test USDC first: node 01-test-usdc.mjs'); process.exit(1); }
if (NET === 'mainnet' && !process.env.TREASURY) { console.error('mainnet needs TREASURY=<a separate wallet>'); process.exit(1); }

const treasury = process.env.TREASURY ? publicKey(process.env.TREASURY) : u.identity.publicKey;
const gate = process.env.OPEN === '1' ? null : process.env.LOCK ? publicKey(process.env.LOCK) : NET === 'mainnet' ? treasury : null;
if (gate) console.log('locked: only', gate.toString(), 'can mint until node 06-open.mjs');
const mint = publicKey(usdc);
const destinationAta = findAssociatedTokenPda(u, { mint, owner: treasury })[0];
await createTokenIfMissing(u, { mint, owner: treasury }).sendAndConfirm(u);

const solUsd = await solPrice(), lamports = lamportsFor(PRICE_USD, solUsd);
console.log('SOL is $' + solUsd + ', so $' + PRICE_USD + ' =', Number(lamports) / 1e9, 'SOL');

const candyMachine = generateSigner(u);
const tx = await create(u, {
  candyMachine,
  collection: publicKey(c.collection),
  collectionUpdateAuthority: u.identity,
  itemsAvailable: SUPPLY,
  isMutable: true,
  configLineSettings: none(),
  hiddenSettings: some({ name: 'rhoom #$ID+1$', uri: BASE + '/rhoom/$ID+1$.json', hash: new Uint8Array(32) }),
  guards: {},
  groups: payGroups({ usdcMint: mint, usdcAta: destinationAta, treasury, lamports, gate })
});
const r = await tx.sendAndConfirm(u);
keep({ machine: candyMachine.publicKey.toString(), treasury: treasury.toString(), treasuryAta: destinationAta.toString(), usdcMint: usdc, locked: gate ? gate.toString() : '' });
console.log('candy machine made:', candyMachine.publicKey.toString(), '\n  treasury', treasury.toString(), '\n ', explorer('tx', sig(r)));
