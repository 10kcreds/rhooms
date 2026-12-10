# rhooms: a pomodoro from the future

> Draft for the Long Tail hackathon README (Consumer Apps track). Final clean-up, screenshots and the demo video
> come last, once rhooms is live on mainnet. The user's notes, tidied; sections marked TODO
> get filled as the build lands. Keep it factual: every claim here should be true of the submitted build.

Rhooms is a focus app: a small lit room drifting in deep space that you travel in while you work. Each focus
session is a trip to somewhere in a shared galaxy, with a calm sound ambience and sound design built to keep you
comfortable and locked in.

## The story

Rhooms began as a local, futuristic pomodoro I built for myself, which is why so much of it is sound ambience,
comforting sound design and styling. During the hackathon I decided to open it up: anyone can mint a rhoom and join a
co-op focus space, with a shared chat for everyone working at the same time.

The rhoom is a natural home for more of your wallet: next, your Solana NFT collections become viewable inside your
own rhoom, hung in the space around you as you work.

Minting on Solana was the natural step: it is a popular, fast and reliable L1, and Coingecko's data backs up the
payment, so you can pay for your rhoom with whatever token you already hold. Rhooms is built to help people (like me)
stay productive and locked in: a web3 focus app, a pomodoro from the future.

## How it works

- **Set your focus time**, as with any pomodoro, then **choose a destination**. Each planet sends its own signal, a
  soundscape of its own, and lies a set travel time away: your focus session is the trip.
- **On arrival**, take a break, or jump straight into your next focus session.
- **The log** keeps every past trip, charted as one voyage. **The Far Reaches** is the leaderboard of every rhoom and
  how far its journeys have taken it.
- **The galaxy is vast** (TODO: settle the wording against the real size), with a wide variety of planets and rare
  titans waiting to be discovered: the first rhoom to reach one is named on it for good.
- **Set your working ambience** with the sound module.

## How it's made

Rhooms runs in the browser with nothing to install. The room, the galaxy and its worlds are drawn in real time with
WebGL through three.js: a serene void of deep space, lit only by your rhoom and the stars around it. The sound is
synthesised live with the Web Audio API: ambient textures, soft interface notes and music, all generated in the browser rather
than looping recordings. The app is served by a Cloudflare Worker, with Durable Objects holding the live comms and
the shared Far Reaches leaderboard.

## What was built from 1 Dec (for the hackathon)

Rhooms itself (the room, the galaxy voyages, the sound) existed before 1 Dec. Cloudflare's deploy history shows the
last pre-hackathon deploy on 13 Nov 2026 (version 51b45800); that version has no wallet or Solana code. Everything below is new, and lives in its own files:

- **Wallet sign-in** (from 3 Dec): sign a message with Phantom, Solflare or Backpack; free, moves nothing.
  `server/src/wallet.js`
- **Global comms** (8 Dec): one live chat for every rhoom online; anyone can read, only minted rhooms can talk.
  `server/src/index.js` (Comms)
- **The mint** (9 Dec): 10,000 rhooms at $1 on a Metaplex Core Candy Machine, paid in USDC or SOL, straight to the
  treasury, 0% royalties. `chain/`, `server/src/mint.js`
- **Pay with any token** (9 Dec): pay the $1 in any Solana token: priced and checked with Coingecko, swapped to
  exactly 1 USDC through Jupiter, then minted. `server/src/pay.js`
- **Coming next, not in this submission:** your Solana NFT collections shown inside your rhoom.

## How Coingecko API is used

Coingecko decides how a rhoom can be paid for. `server/src/pay.js`:

- **Which of your tokens can pay.** Every token in the wallet is priced in one call
  (`/onchain/networks/solana/tokens/multi/{addresses}`). Tokens that can't cover $1, or whose pools hold almost
  nothing, are shown but can't be picked. This filters out spam tokens that look valuable but can't be sold.
- **A safety check in plain words** before the wallet is asked for anything (`/onchain/networks/solana/tokens/{address}/info`
  and `?include=top_pools`): fixed supply or not (mint authority), freezable or not, how much the top 10 wallets hold,
  how much sits in its pools, how long it has traded. A honeypot flag or thin liquidity stops the payment.
- **A fair price.** The swap route's quote is held against Coingecko's price. If it would cost more than 6% over
  Coingecko's price for the same dollar, the payment is refused.
- **SOL at $1.** The SOL price option is set from Coingecko's SOL price, and `chain/05-price.mjs` keeps it there.

All data shown is attributed: "data by CoinGecko".

## How Solana is used

TODO (as built): wallet sign-in by signed message; each rhoom is a Metaplex Core asset minted from a Candy Machine;
USDC / SOL payment through Candy Guard groups; any-token payment through a Jupiter swap into USDC; holding a rhoom
unlocks comms.

## Setup

TODO: `.env.example`, worker setup, chain scripts.

## Data attribution

TODO: "Data by Coingecko" wherever prices or token data are shown, per Coingecko's attribution guide.
