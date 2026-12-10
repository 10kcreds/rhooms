/* devnet only: a stand-in for USDC (6 decimals, like the real one), so the $1 mint can be tried with play money.
   node 01-test-usdc.mjs              make the token (once) and give this wallet 1,000 of it
   node 01-test-usdc.mjs <wallet>     send 10 to another wallet (a Phantom you test with) */
import { generateSigner, publicKey, some } from '@metaplex-foundation/umi';
import { createMint, mintTokensTo, createTokenIfMissing, findAssociatedTokenPda, setComputeUnitPrice } from '@metaplex-foundation/mpl-toolbox';
import { umi, NET, cfg, keep, sig, explorer, needSol } from './lib.mjs';

if (NET !== 'devnet') { console.error('test USDC is devnet only; mainnet uses the real USDC'); process.exit(1); }
const u = umi();
await needSol(u, 0.01);
let c = cfg();

if (!c.usdc) {
  const mint = generateSigner(u);
  const r = await createMint(u, { mint, decimals: 6, mintAuthority: u.identity.publicKey, freezeAuthority: null }).sendAndConfirm(u);
  c = keep({ usdc: mint.publicKey.toString() });
  console.log('test USDC made:', c.usdc, '\n ', explorer('tx', sig(r)));
}

const to = process.argv[2] ? publicKey(process.argv[2]) : u.identity.publicKey;
const amount = process.argv[2] ? 10 : 1000;
const mint = publicKey(c.usdc);
const r = await createTokenIfMissing(u, { mint, owner: to })
  .add(mintTokensTo(u, { mint, token: findAssociatedTokenPda(u, { mint, owner: to }), amount: BigInt(amount * 1e6) }))
  .sendAndConfirm(u);
console.log('sent', amount, 'test USDC to', to.toString(), '\n ', explorer('tx', sig(r)));
