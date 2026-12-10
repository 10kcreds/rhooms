/* Keep the SOL price at $1: reads today's SOL price and, if the mint's SOL amount is off by more than 3%,
   sets it again. Everything else in the mint (USDC price, treasury) is kept exactly as it is.
   Run by hand, or on a schedule from this machine (never from the worker: this key controls the mint).
   node 05-price.mjs          check and update
   node 05-price.mjs --check  only show the numbers */
import { publicKey } from '@metaplex-foundation/umi';
import { fetchCandyGuard, findCandyGuardPda, updateCandyGuard } from '@metaplex-foundation/mpl-core-candy-machine';
import { umi, cfg, sig, explorer, needSol, PRICE_USD, solPrice, lamportsFor } from './lib.mjs';

const u = umi(), c = cfg();
if (!c.machine) { console.error('make the candy machine first: node 03-machine.mjs'); process.exit(1); }
const guardPk = findCandyGuardPda(u, { base: publicKey(c.machine) });
const g = await fetchCandyGuard(u, guardPk);
const solG = g.groups.find(x => x.label === 'sol');
if (!solG || solG.guards.solPayment.__option !== 'Some') { console.error('this mint has no SOL option'); process.exit(1); }
const now = solG.guards.solPayment.value.lamports.basisPoints;
const solUsd = await solPrice(), want = lamportsFor(PRICE_USD, solUsd);
const drift = Math.abs(Number(now) - Number(want)) / Number(want);
console.log('SOL $' + solUsd, '· mint asks', Number(now) / 1e9, 'SOL (= $' + (Number(now) / 1e9 * solUsd).toFixed(3) + ') · $1 is', Number(want) / 1e9, 'SOL');
if (process.argv.includes('--check') || drift < 0.03) { console.log(drift < 0.03 ? 'close enough, nothing to do' : ''); process.exit(0); }
await needSol(u, 0.005);
const groups = g.groups.map(x => x.label !== 'sol' ? x : { label: 'sol', guards: { ...x.guards,
  solPayment: { __option: 'Some', value: { ...x.guards.solPayment.value, lamports: { basisPoints: want, identifier: 'SOL', decimals: 9 } } } } });
const r = await updateCandyGuard(u, { candyGuard: guardPk, guards: g.guards, groups }).sendAndConfirm(u);
console.log('SOL price set to', Number(want) / 1e9, 'SOL', '\n ', explorer('tx', sig(r)));
