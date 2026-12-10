/* Where things stand: this wallet, and the collection and machine if they exist. */
import { publicKey } from '@metaplex-foundation/umi';
import { fetchCandyMachine } from '@metaplex-foundation/mpl-core-candy-machine';
import { umi, NET, cfg, solBalance, explorer } from './lib.mjs';

const u = umi(), c = cfg();
console.log(NET, 'wallet', u.identity.publicKey.toString(), '·', await solBalance(u), 'SOL');
for (const k of ['usdc', 'collection', 'machine', 'treasury']) if (c[k]) console.log(' ', k.padEnd(10), c[k], explorer('address', c[k]));
if (c.machine) {
  const cm = await fetchCandyMachine(u, publicKey(c.machine));
  console.log('  minted', Number(cm.itemsRedeemed), 'of', Number(cm.data.itemsAvailable));
}
/* the worker's settings for this mint: paste into "vars" in server/wrangler.jsonc */
if (c.machine) console.log('\nworker vars:', JSON.stringify({ CLUSTER: NET, COLLECTION: c.collection, MACHINE: c.machine, TREASURY: c.treasury, USDC_MINT: c.usdcMint || c.usdc }));
