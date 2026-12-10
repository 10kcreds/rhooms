# rhooms: a pomodoro from the future

> Draft for the Long Tail hackathon README (Consumer Apps track). Final clean-up, screenshots and the demo video
> come last, once rhooms is live on mainnet. The user's notes, tidied; sections marked TODO
> get filled as the build lands. Keep it factual: every claim here should be true of the submitted build.

Rhooms is a focus app: a small lit room drifting in deep space that you travel in while you work. Each focus
session is a trip to somewhere in a shared galaxy, with a calm sound ambience and sound design built to keep you
comfortable and locked in.

## The story

<!-- the user's raw notes (11 Dec), to be worded into the final story; not final wording:
  - Started as a tool for myself: a remote worker in web3, working around the clock; something to help me lock in
    and focus on tasks.
  - Instead of pomodoro timers or "study with me" videos on YouTube, I built my own gamified version: one I can look
    back on to see progress, with saved stats, and a custom working ambience to make me even more productive.
  - It was in development but never released or complete before 1 Dec.
  - The blockchain part came after 1 Dec as the answer to two problems: progress kept in the browser's cache is easy
    to lose, and a normal login would mean collecting emails. Connecting a wallet and minting (almost free, $1) proves
    ownership and carries your rhoom to any device. [cloud save must exist for this claim to be true]
  - Why Solana: second only to Ethereum by DeFi TVL (DefiLlama, Dec 2026: ETH $32.7bn, SOL $4.2bn), and much faster
    and cheaper to run on.
-->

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
- **Rhoom save**: a minted rhoom's progress (log, room, sound) is kept under its number on the server, so it
  opens with everything on any device once the wallet is connected. `server/src/index.js` (Reaches, `/save/`)
- **Space weather**: the sky reads the crypto market live from Coingecko, as ambience and as a quiet market report
  (see below). `server/src/weather.js`, `server/src/index.js` (Reaches, `wx`), `rhooms-room.html` (`Wx`, `WxPanel`)
- **Coming next, not in this submission:** your Solana NFT collections shown inside your rhoom.

## How Coingecko API is used

Coingecko does two jobs in rhooms. It decides how a rhoom can be paid for, and it sets the weather of the galaxy
around you while you work.

### 1. Paying for a rhoom with any token

`server/src/pay.js`:

- **Which of your tokens can pay.** Every token in the wallet is priced in one call
  (`/onchain/networks/solana/tokens/multi/{addresses}`). Tokens that can't cover $1, or whose pools hold almost
  nothing, are shown but can't be picked. This filters out spam tokens that look valuable but can't be sold.
- **A safety check in plain words** before the wallet is asked for anything (`/onchain/networks/solana/tokens/{address}/info`
  and `?include=top_pools`): fixed supply or not (mint authority), freezable or not, how much the top 10 wallets hold,
  how much sits in its pools, how long it has traded. A honeypot flag or thin liquidity stops the payment.
- **A fair price.** The swap route's quote is held against Coingecko's price. If it would cost more than 6% over
  Coingecko's price for the same dollar, the payment is refused.
- **SOL at $1.** The SOL price option is set from Coingecko's SOL price, and `chain/05-price.mjs` keeps it there.

### 2. Space weather: the market, read as sky

Rhooms is built for people who work in web3, and they keep one eye on the market all day. That usually means a
chart open in another tab, which breaks the focus rhooms is there to protect. Space weather lets the sky do it
instead: the galaxy around your rhoom follows the crypto market, read live from Coingecko.

It works on two levels:

- **As ambience.** A quiet market leaves the galaxy its usual calm navy. When prices move, auroras roll in across
  the whole sky: green, blue and violet as the market rises; red as it falls, with the galaxy darkening toward
  black. Stars flicker more and shooting stars come more often. Every change eases in over a minute or so, never
  snapping, and the weather rests while you're on a journey, so it only shows at idle and on breaks.
- **As a market reading.** The first line of the bearings readout says, for example, `WEATHER STORM ↓`. Clicking it
  opens a short report: the state in plain words ("markets are volatile right now, and falling…"), the hour, four
  hours and day for the market as a whole, BTC, ETH and SOL with price and 1h / 24h change, and the total crypto
  market cap and its day. All of it carries "market price data powered by CoinGecko".

You can tell how the market is doing from the colour of the sky, without leaving your work. It is a reading, not
a trading signal.

#### What it reads

| Endpoint | Used for |
|---|---|
| `/coins/{id}/market_chart?vs_currency=usd&days=1` for `bitcoin`, `ethereum`, `solana` | 5-minute prices over the last 24 hours: the weather itself |
| `/global` | total crypto market cap and its 24h change (report only) |

#### How the weather is worked out

`server/src/weather.js`, function `read()`:

1. **One market line.** Each coin's day of 5-minute prices is set against its own start of day, then blended:
   **BTC 50%, ETH 25%, SOL 25%**.
2. **Three moves** on that line: the last hour `r1h` (12 points), the last four hours `r4h` (48 points) and the
   whole day `r24h`.
3. **Mood (direction)**, from −1 to 1. It leans mostly on the hour, with the longer timeframes as lighter weights.
   Each move is measured against a typical move for its timeframe (0.6% for an hour, 1.5% for four hours, 3.5% for
   a day):

   ```
   mood = tanh( 0.7 · r1h / 0.6%  +  0.2 · r4h / 1.5%  +  0.1 · r24h / 3.5% )
   ```

   `↑` above 0.2, `↓` below −0.2, `→` between. With the longer timeframes flat, about ±0.17% in an hour turns the
   arrow.
4. **Jumpiness**: how widely prices swung over the last hour, from the spread (standard deviation) of its 5-minute
   moves, divided by the same measure for a normal hour today (the median of the day's hours). 1.0 is an ordinary
   hour; 2.0 is twice as choppy as usual.
5. **Energy (how active)**, from 0 to 1. It blends jumpiness (55%) with the size of the hour's move (45%, full at 2%):

   ```
   energy = clamp( 0.55 · (jumpiness − 0.8) / 1.6  +  0.45 · |r1h| / 2% ,  0, 1 )
   ```

6. **The word:**

   | State | Energy | For example |
   |---|---|---|
   | calm | below 0.34 | ordinary swings, and less than about 1.2% in an hour |
   | restless | 0.34 to 0.67 | about 1.2% in an hour, or swings twice their usual size |
   | storm | 0.67 and above | about 2.7% in an hour, or swings 2.75 times their usual size |

The room turns mood and energy into sky. Aurora strength rises with energy, starting a little before "restless"
(energy 0.22), so the sky hints at activity before the label changes. Mood picks the colours and how far the
galaxy darkens.

#### One reading for everyone

Rooms never call Coingecko themselves. A single Durable Object (the same one that holds the Far Reaches) asks
Coingecko at most once every five minutes, keeps the reading, and serves it to every rhoom. Each Cloudflare data
centre holds a one-minute copy in front of it. Requests that arrive while a reading is being fetched share that
one fetch, and if Coingecko can't be reached, the last good reading stays up. That is 4 calls every 5 minutes,
about 35,000 a month, no matter how many rhooms are open. Tested: 51 requests at once cost exactly 4 Coingecko calls.

All data shown is attributed: "data by CoinGecko" in the credits, and "market price data powered by CoinGecko" on
the weather report.

## How Solana is used

TODO (as built): wallet sign-in by signed message; each rhoom is a Metaplex Core asset minted from a Candy Machine;
USDC / SOL payment through Candy Guard groups; any-token payment through a Jupiter swap into USDC; holding a rhoom
unlocks comms.

## Setup

TODO: `.env.example`, worker setup, chain scripts.

## Data attribution

TODO: "Data by Coingecko" wherever prices or token data are shown, per Coingecko's attribution guide.
