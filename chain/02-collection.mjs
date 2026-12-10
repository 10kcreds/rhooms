/* The rhooms collection: one Metaplex Core collection every rhoom belongs to.
   No royalties plugin (0%, 4 Dec decision). This wallet stays its update authority, so the name and the
   address its details are read from can still change later. */
import { generateSigner } from '@metaplex-foundation/umi';
import { createCollection } from '@metaplex-foundation/mpl-core';
import { umi, cfg, keep, sig, explorer, needSol, BASE } from './lib.mjs';

const u = umi();
await needSol(u, 0.003);
if (cfg().collection) { console.log('the collection already exists:', cfg().collection); process.exit(0); }

const collection = generateSigner(u);
const r = await createCollection(u, { collection, name: 'rhooms', uri: BASE + '/collection.json' }).sendAndConfirm(u);
keep({ collection: collection.publicKey.toString() });
console.log('collection made:', collection.publicKey.toString(), '\n ', explorer('tx', sig(r)));
