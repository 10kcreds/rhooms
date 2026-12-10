# rhooms: a pomodoro from the future

Rhooms is a co-op focus app: an ambient workspace built to help you reach deep focus. Like a pomodoro, each
session is timed, but here it's a journey. You pick a signal in a shared galaxy and travel to it while you work.
Calm, customisable ambience and sound design, tuned the way you like it, keep you locked in.

Rhooms began as a local, futuristic pomodoro timer I built for myself, which is why so much of it is sound. The
ticks, clicks, pings and drones are there to make it feel like floating in space. You can add musical tones on top
and fine-tune it all with the built-in sound mixer. My background in music shaped it: it's a tool made to my own
taste, with my soul in it.

Message other rhooms, explore a vast galaxy, and look back on how far you've travelled.

Built for people who love the solitude of working alone, without feeling alone.

**Live app:** https://rhooms.rhooms-server.workers.dev · **Demo video:** _coming soon_ · Built for the CoinGecko ×
Superteam **Long Tail** hackathon, Consumer Apps track.

<!-- screenshots: 2-4 to add here -->

## How it's made

Rhooms runs in your browser with nothing to install: deliberately light and minimal, as a pomodoro timer should be.

- **Visuals.** The rhoom, the galaxy, its planets and every effect are drawn in real time with WebGL through three.js.
- **Sound.** Everything you hear is synthesised live with the Web Audio API, generated in the browser rather than
  played from looping recordings.
- **Server.** The app is served by a Cloudflare Worker. Durable Objects hold the live comms, the shared Far Reaches
  leaderboard and, for minted rhooms, your saved progress.
- **Solana.** Wallet sign-in and minting run on Solana: fast, reliable and cheap. Signing in is free, and a rhoom
  costs $1 to mint.
- **CoinGecko.** CoinGecko's API prices the mint, so you can pay with whichever Solana token you hold. It also powers
  the space weather: the galaxy's colours and auroras follow live crypto price movements.

## How it works

- **Open a rhoom for free** in your browser: everything works, but your progress is kept only in this browser.
  Or **connect your wallet** (Phantom, Solflare or Backpack) to mint a rhoom for $1, or sign in with one you
  already hold: your rhoom then opens with all its progress on any device.
- **Set your focus time by choosing a destination.** Each planet sends its own signal sound and has its own look,
  and no two are alike. The trip is your focus session.
- **On arrival**, take a short break or jump straight into your next focus session.
- **The log** keeps every past trip, charted as one voyage. **The Far Reaches** is the leaderboard of every minted
  rhoom and how far its journeys have taken it.
- **The galaxy is vast**, with a wide variety of planets and rare titans waiting to be discovered. The first rhoom
  to reach a titan is named on it for good.
- **Set your working ambience** with the sound module. The sky sets its own: space weather follows the crypto
  market, so if a bright aurora rolls in, open the weather report to see what the market is doing.

## What was built from 1 Dec (for the hackathon)

While I was building rhooms, the CoinGecko × Superteam Long Tail hackathon gave me the idea to open it up to others:
a saved space for your progress and a shared chat, with the blockchain as the key to get in. Connect your wallet and
your rhoom opens on any device.

Until then, a rhoom lived only in your browser: clear it and your progress was gone. A normal login would have meant
collecting emails. A wallet and a $1 mint solve both: they prove the rhoom is yours, with nothing to sign up for.

Rhooms itself (the room, the galaxy voyages, the sound) existed before 1 Dec. Cloudflare's deploy history shows the
last pre-hackathon deploy on 13 Nov 2026 (version 51b45800); that version has no wallet or Solana code. Everything below is new, and lives in its own files:

- **Wallet sign-in** (from 3 Dec): sign a message with Phantom, Solflare or Backpack; free, moves nothing.
  `server/src/wallet.js`
- **Global comms** (8 Dec): one live chat for every rhoom online; anyone can read, only minted rhooms can talk.
  `server/src/index.js` (Comms)
- **The mint** (9 Dec): 10,000 rhooms at $1 on a Metaplex Core Candy Machine, paid in USDC or SOL, straight to the
  treasury, 0% royalties. `chain/`, `server/src/mint.js`
- **Pay with any token** (9 Dec): pay the $1 in any Solana token: priced and checked with CoinGecko, swapped to
  exactly 1 USDC through Jupiter, then minted. `server/src/pay.js`
- **Rhoom save**: a minted rhoom's progress (log, room, sound) is kept under its number on the server, so it
  opens with everything on any device once the wallet is connected. `server/src/index.js` (Reaches, `/save/`)
- **Space weather**: the sky reads the crypto market live from CoinGecko, as ambience and as a quiet market report
  (see below). `server/src/weather.js`, `server/src/index.js` (Reaches, `wx`), `rhooms-room.html` (`Wx`, `WxPanel`)
- **Coming next, not in this submission:** your Solana NFT collections shown inside your rhoom.

## How Coingecko API is used

CoinGecko does two jobs in rhooms. It decides how a rhoom can be paid for, and it sets the weather of the galaxy
around you while you work.

### 1. Paying for a rhoom with any token

`server/src/pay.js`:

- **Which of your tokens can pay.** Every token in the wallet is priced in one call
  (`/onchain/networks/solana/tokens/multi/{addresses}`). Tokens that can't cover $1, or whose pools hold almost
  nothing, are shown but can't be picked. This filters out spam tokens that look valuable but can't be sold.
- **A safety check in plain words** before the wallet is asked for anything (`/onchain/networks/solana/tokens/{address}/info`
  and `?include=top_pools`): fixed supply or not (mint authority), freezable or not, how much the top 10 wallets hold,
  how much sits in its pools, how long it has traded. A honeypot flag or thin liquidity stops the payment.
- **A fair price.** The swap route's quote is held against CoinGecko's price. If it would cost more than 6% over
  CoinGecko's price for the same dollar, the payment is refused.
- **SOL at $1.** The SOL price option is set from CoinGecko's SOL price, and `chain/05-price.mjs` keeps it there.

### 2. Space weather: the market, read as sky

Rhooms is built for people who work in web3, and they keep one eye on the market all day. That usually means a
chart open in another tab, which breaks the focus rhooms is there to protect. Space weather lets the sky do it
instead: the galaxy around your rhoom follows the crypto market, read live from CoinGecko.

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

Rooms never call CoinGecko themselves. A single Durable Object (the same one that holds the Far Reaches) asks
CoinGecko at most once every five minutes, keeps the reading, and serves it to every rhoom. Each Cloudflare data
centre holds a one-minute copy in front of it. Requests that arrive while a reading is being fetched share that
one fetch, and if CoinGecko can't be reached, the last good reading stays up. That is 4 calls every 5 minutes,
about 35,000 a month, no matter how many rhooms are open. Tested: 51 requests at once cost exactly 4 CoinGecko calls.

All data shown is attributed: "data by CoinGecko" in the credits, and "market price data powered by CoinGecko" on
the weather report.

## How Solana is used

Solana is the key to your rhoom. I chose it because it's fast, reliable and cheap to use, which matters when a
rhoom costs $1, and because it's the second-largest chain by DeFi value locked, after Ethereum, so most people in
web3 already have a Solana wallet.

- **Wallet sign-in.** Connect Phantom, Solflare or Backpack and sign a one-time message. It's free and moves
  nothing. The server checks the signature and gives your browser a signed pass that lasts 30 days.
  `server/src/wallet.js`
- **Each rhoom is a Metaplex Core asset**, numbered `rhoom #1` to `rhoom #10000`, in one collection with 0%
  royalties, so a rhoom can be traded. Its details are served live from `/rhoom/N.json`, so its traits (focus
  hours, light-years travelled, worlds visited, titans reached and discovered) grow as the rhoom is used.
- **The mint** is a Core Candy Machine: 10,000 rhooms at $1, one per wallet. You pay 1 USDC or $1 of SOL (two Candy
  Guard groups), straight to the treasury. The server builds each mint transaction and simulates it before your
  wallet opens, so problems show up in plain words ("this wallet needs 1 usdc for the mint") instead of as a failed
  transaction. Your wallet signs and sends it. `chain/`, `server/src/mint.js`
- **Pay with any token.** Hold something other than USDC or SOL? CoinGecko prices and checks it, Jupiter swaps
  exactly enough of it into 1 USDC, and the USDC mint takes that dollar. The treasury only ever receives USDC.
  `server/src/pay.js`
- **Holding a rhoom is your way in.** The server reads which rhooms a wallet holds from the chain (Helius DAS
  `searchAssets`). Holding one lets you talk in the global comms, appear on the Far Reaches, claim titans and be
  heard on other rhooms' scans, and it keeps your progress saved under your rhoom's number, on any device.

On-chain (mainnet):

| | Address |
|---|---|
| Collection | [`Ed7Zk4rB5hdna5sYVEXyXqDsxuPJpq1XW9b3cgRTVYHx`](https://solscan.io/account/Ed7Zk4rB5hdna5sYVEXyXqDsxuPJpq1XW9b3cgRTVYHx) |
| Candy Machine | [`C4iQzABMF4pZGF5chG4GP4vwQEddtXKhiQgiZG55jN8E`](https://solscan.io/account/C4iQzABMF4pZGF5chG4GP4vwQEddtXKhiQgiZG55jN8E) |
| Treasury | [`JA89UrtbhWxV9C2vAYunnjxm1CniDwhQnU8ZtrfyJypx`](https://solscan.io/account/JA89UrtbhWxV9C2vAYunnjxm1CniDwhQnU8ZtrfyJypx) |

## Setup

Rhooms is one Cloudflare Worker that serves the page and runs the server. You need Node 20 or newer; no
Cloudflare account is needed to run it locally.

### Run it locally

```bash
git clone https://github.com/10kcreds/rhooms.git
cd rhooms/server
npm install
cp .env.example .dev.vars   # optional: fill in the keys you have (see below)
npm run dev                 # copies the page into public/, then starts the worker
```

Open http://localhost:8787 and choose **open a rhoom**. The room, the galaxy, journeys, sound and the log all work
with no keys at all. Each key in `.dev.vars` switches on more:

| Key | Switches on |
|---|---|
| `AUTH_SECRET` | wallet sign-in (any long random string, e.g. `openssl rand -hex 32`) |
| `SOLANA_RPC` | minting, rhoom ownership checks, rhoom save (a Solana RPC with DAS, e.g. Helius) |
| `COINGECKO_KEY` | space weather and paying with any token (a paid CoinGecko API key: the code uses `pro-api.coingecko.com`) |

`server/wrangler.jsonc` points at the live mainnet collection and Candy Machine (public addresses), so a local
mint is a real $1 mint. To try minting with play money, make your own on devnet (below).

### Your own collection on devnet (optional)

The chain scripts create the collection and the Candy Machine. They read a keypair from
`~/.config/solana/rhooms-devnet.json` (or `KEYPAIR=path`), never from inside the project. Fund it with devnet SOL
from https://faucet.solana.com, then:

```bash
cd chain
npm install
npm run usdc         # a devnet stand-in for USDC, with 1,000 of it for you
npm run collection   # the Metaplex Core collection
npm run machine      # the Candy Machine: 10,000 at $1, USDC and SOL groups
npm run mint         # one test mint, paid in USDC (node 04-mint.mjs sol to pay in SOL)
npm run status       # where everything stands
```

Each script saves what it creates in `chain/devnet.json`. Copy those addresses into the `vars` in
`server/wrangler.jsonc` and set `CLUSTER` to `devnet`. `NET=mainnet` runs the same scripts on mainnet.
`npm run price` keeps the SOL price at $1 and `npm run open` opens the mint to everyone, one per wallet.

### Deploy

```bash
cd server
npx wrangler secret put AUTH_SECRET     # and SOLANA_RPC, COINGECKO_KEY
npm run deploy
```

## Credits and data attribution

- **Built by** [@defikid](https://x.com/defikid)
- **Powered by** [Solana](https://solana.com)
- **Data by** [CoinGecko](https://www.coingecko.com/en/api)
- **Built on** [three.js](https://threejs.org)
- Also built with [Metaplex Core](https://developers.metaplex.com/core) and Core Candy Machine,
  [Jupiter](https://jup.ag) for swaps, [Helius](https://helius.dev) for Solana RPC,
  [Cloudflare Workers](https://workers.cloudflare.com) and Durable Objects, and the
  [Kanit](https://fonts.google.com/specimen/Kanit) typeface.

CoinGecko is credited wherever its data appears in the app:

- **The credits** on the opening screen and in the "what is rhooms?" card: "data by CoinGecko", with its logo.
- **Paying with any token**: "prices and checks · data by CoinGecko".
- **The space weather report**: "market price data powered by CoinGecko".
