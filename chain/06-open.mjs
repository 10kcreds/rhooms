/* Open the mint to everyone: lifts the one-wallet gate of the locked launch and sets one rhoom per wallet
   (10 Dec decision: a rhoom is an access key, one is all a wallet needs). Prices and the treasury stay exactly as
   they are. Run once the test mints (USDC, SOL, any token) have all worked. PER_WALLET=0 opens without the limit.
   node 06-open.mjs          open it
   LOCK=<wallet> node 06-open.mjs   lock it again to one wallet (to pause, say) */
import { publicKey } from '@metaplex-foundation/umi';
import { fetchCandyGuard, findCandyGuardPda, updateCandyGuard } from '@metaplex-foundation/mpl-core-candy-machine';
import { umi, cfg, keep, sig, explorer, needSol } from './lib.mjs';

const u = umi(), c = cfg();
if (!c.machine) { console.error('make the candy machine first: node 03-machine.mjs'); process.exit(1); }
await needSol(u, 0.002);
const guardPk = findCandyGuardPda(u, { base: publicKey(c.machine) });
const g = await fetchCandyGuard(u, guardPk);
const lock = process.env.LOCK ? { __option: 'Some', value: { address: publicKey(process.env.LOCK) } } : { __option: 'None' };
const per = process.env.PER_WALLET === undefined ? 1 : +process.env.PER_WALLET;
/* one counter for all groups, so usdc, sol and any token together make one per wallet */
const limit = per > 0 ? { __option: 'Some', value: { id: 1, limit: per } } : { __option: 'None' };
/* the limit goes in the defaults, which every group inherits: the program refuses the same id in two groups (6043) */
const groups = g.groups.map(x => ({ label: x.label, guards: { ...x.guards, addressGate: lock, mintLimit: { __option: 'None' } } }));
const r = await updateCandyGuard(u, { candyGuard: guardPk, guards: { ...g.guards, mintLimit: limit }, groups }).sendAndConfirm(u);
keep({ locked: process.env.LOCK || '' });
console.log(process.env.LOCK ? 'locked to ' + process.env.LOCK : 'the mint is open to everyone', per > 0 ? '· ' + per + ' per wallet' : '· no per-wallet limit', '\n ', explorer('tx', sig(r)));
