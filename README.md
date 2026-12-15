# rhooms: a pomodoro from the future

Rhooms is a co-op focus app: an ambient workspace built to help you reach deep focus. Like a pomodoro, each
session is timed, but here it's a journey. You pick a signal in a shared galaxy and travel to it while you work.
Calm, customisable ambience and sound design, tuned the way you like it, keep you locked in.

Rhooms began as a local, futuristic pomodoro timer I built for myself, which is why so much of it is sound. The
ticks, clicks, pings and drones are there to make it feel like floating in space. You can add musical tones on top
and fine-tune it all with the built-in sound mixer. My background in music shaped it: it's a tool made to my own
taste, with my soul in it.

I'm also a trader, so rhooms doubles as a quick market read that I can watch and listen to. Its visuals and sound
cues carry price moves and leverage cascades (from CoinGecko), Solana's transactions per second (from the chain
itself), Bitcoin's blocks and fees and Ethereum's gas, and even space weather (from NOAA's Space Weather Prediction
Center), so I stay informed without leaving my work.

Message other rhooms, explore a vast galaxy, and look back on how far you've travelled.

Built for people who love the solitude of working alone, without feeling alone.

**Live app:** https://rhooms.rhooms-server.workers.dev · **Demo video:** [on X](https://x.com/DeFiKid/status/2132125303778791508) · Built for the CoinGecko ×
Superteam **Long Tail** hackathon, Consumer Apps track.

<table>
  <tr>
    <td width="50%"><a href="docs/screenshots/main-visual.jpg"><img src="docs/screenshots/main-visual.jpg" alt="The rhoom at rest, with the market report open on the left and global comms on the right"></a></td>
    <td width="50%"><a href="docs/screenshots/focus-journey.jpg"><img src="docs/screenshots/focus-journey.jpg" alt="A focus journey to the ice world Morlo II, nine minutes to go, under a green aurora"></a></td>
  </tr>
  <tr>
    <td valign="top"><b>The rhoom.</b> At rest, with global comms on the right and the market report on the left: BTC, ETH and SOL
      and their moves (market price data powered by CoinGecko), and Solana's transactions per second against its usual.</td>
    <td valign="top"><b>A focus journey.</b> On the way to Morlo II, an ice world, with nine minutes to go. A rising market
      lights the sky green, and big trades are listed bottom left as they fly in.</td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/market-storm-aurora.jpg"><img src="docs/screenshots/market-storm-aurora.jpg" alt="The rhoom under a full aurora in a volatile market, with a list of big trades"></a></td>
    <td width="50%"><a href="docs/screenshots/sound-module.jpg"><img src="docs/screenshots/sound-module.jpg" alt="The sound module: the Station visual beside the mixer of music and ambience layers"></a></td>
  </tr>
  <tr>
    <td valign="top"><b>A market storm.</b> A volatile, rising market fills the galaxy with aurora, with big BTC, ETH and SOL
      trades and a $2.2M ETH cascade in the list. (Taken before the market's top level was renamed VOLATILE.)</td>
    <td valign="top"><b>The sound module.</b> Every sound is synthesised live in the browser: music layers, effects and
      ambience, mixed to taste, with a visual that plays along to what you hear.</td>
  </tr>
</table>

## How it's made

Rhooms runs in your browser with nothing to install: deliberately light and minimal, as a pomodoro timer should be.

- **Visuals.** The rhoom, the galaxy, its planets and every effect are drawn in real time with WebGL through three.js.
- **Sound.** Everything you hear is synthesised live with the Web Audio API, generated in the browser rather than
  played from looping recordings.
- **Server.** The app is served by a Cloudflare Worker. Durable Objects hold the live comms, the shared Far Reaches
  leaderboard and, for minted rhooms, your saved progress.
- **Solana.** Wallet sign-in and minting run on Solana: fast, reliable and cheap. Signing in is free, and a rhoom
  costs $1 to mint. The chain's own activity also moves the stars in the sky.
- **CoinGecko.** CoinGecko's API prices the mint, so you can pay with whichever Solana token you hold. It also makes
  the rhoom market reactive: the galaxy's colours and auroras follow live crypto prices, and big BTC, ETH and SOL
  trades fly into your rhoom as green and red pings of light and sound.

## How it works

- **Open a rhoom for free** in your browser: everything works, but your progress is kept only in this browser.
  Or **connect your wallet** (Phantom, Solflare or Backpack) to mint a rhoom for $1, or sign in with one you
  already hold: your rhoom then opens with all its progress on any device.
- **Set your focus time by choosing a destination.** Each planet sends its own signal sound and has its own look,
  and no two are alike. The trip is your focus session. In a hurry? Press Space three times: scan, take the nearest
  signal, set off. On arrival, Space scans again.
- **On arrival**, take a short break or jump straight into your next focus session.
- **The log** keeps every past trip, charted as one voyage. **The Far Reaches** is the leaderboard of every minted
  rhoom and how far its journeys have taken it.
- **The galaxy is vast**, with a wide variety of planets and rare titans waiting to be discovered. The first rhoom
  to reach a titan is named on it for good, and the comms tell every rhoom online.
- **Set your working ambience** with the sound module. The rest of the ambience sets itself: the sky, the light
  and some of the sound follow the crypto market and the Solana blockchain (see below).

## A living ambience: the market, the chain and the sun

Working in web3 means I need to know where the market is at all times, without it pulling me away from my work. A
chart in another tab breaks focus; ignoring the market isn't an option either. So the rhoom does the watching. Its
ambience is alive, powered by the crypto market, the Solana blockchain and real space weather, and it translates
their activity into a canvas of light and sound. A calm sky means a calm market. When something big happens, you see it from the corner of
your eye, or hear it from another tab, and you stay in tune without ever looking at a candle.

Everything that reacts:

| | What you see and hear | What drives it |
|---|---|---|
| **Market weather** | The galaxy's colours follow the market. Calm navy when prices are steady; green, blue and violet auroras as the market rises; red, with the galaxy darkening, as it falls. | BTC, ETH and SOL prices (CoinGecko), read every 5 minutes |
| **Live market conditions** | The readout in the corner (`LIVE MARKET CONDITIONS VOLATILE ↓`) opens a short report: the market's state in plain words, BTC, ETH and SOL with their moves, and the total market cap. Below it, a NETWORKS block: Solana's transactions per second, Bitcoin's next-block fee and Ethereum's gas, each against its own last six hours (QUIET, STEADY, BUSY or FRENZY), with those hours drawn as a small line. | The same reading; Solana's own RPC, mempool.space and Etherscan, every minute |
| **Market pings** | Big BTC, ETH and SOL trades fly into the rhoom as lights and soft tones: green for a buy, red for a sell, bigger trades brighter and longer. Each is typed into a short list in the corner with its size and how long ago it happened. | On-chain trades (CoinGecko), read every minute |
| **Cascades** | When leveraged positions close fast in a sharp move (most often liquidations), a long run of pings sweeps through the rhoom, a low rumble builds, and the sky breaks into a storm. The line in the corner counts up the dollars of positions closed. | Open interest across the derivatives market (CoinGecko), every minute |
| **Live space weather** | A second readout under it (`LIVE SPACE WEATHER QUIET · KP 1.0`, or `G2 STORM · KP 6.3` in a geomagnetic storm) opens a space weather report: the Kp index now in plain words, Kp for the past two days and NOAA's three-day forecast, the solar wind and the sun's X-rays over the last day, and NOAA's storm scales. | NOAA's Space Weather Prediction Center, read every minute |
| **Storm flashes** | When the market is volatile and Earth's magnetic field is at least active (Kp 4), the aurora flashes from within: silent and intermittent, mostly far and faint, coming more often and closer the stronger the geomagnetic storm. | The market reading and NOAA's Kp, together |
| **Bitcoin blocks** | About every ten minutes, when Bitcoin finds a block, one gold ping breathes out and lands in the rhoom with its own low bell, and a line is typed in the corner: `BLOCK ◆ 979,961 BTC · 4,565 TX · VIABTC`. Gold is only ever a block; the room's own random pings stay magenta, cyan and violet. | New blocks (mempool.space), checked every minute |
| **By ear** | With the rhoom in a background tab, the pings and cascades keep playing as sound alone, and the lines are waiting in the corner when you come back. | The same feed |
| **The Solana pulse** | The stars twinkle faster and harder as Solana gets busier than usual, and in a real burst, waves of light roll across them. | Solana's own transaction counts (the chain's RPC), every minute |

Why space weather? I've followed it for years, and high Kp readings and geomagnetic storms have often lined up with
volatile markets. Many traders watch the storm forecasts to prepare for unrest. Rhooms shows it beside the market as
a second reading, so the two can be seen together; it's an insight to watch, not a signal.

The market is mostly flat, with short bursts of madness, so most of the time the rhoom is simply calm. The sky effects
ease in over a minute or so and rest during a focus trip, so the view stays still while you work; the pings keep
coming, by light or by ear. One switch in the room module, **market reactive**, turns the pings and the Solana pulse
off for anyone who would rather not have them. How each one reads its data is set out in
[How Coingecko API is used](#how-coingecko-api-is-used), [How Solana is used](#how-solana-is-used) and
[Live space weather](#live-space-weather).

## What was built from 1 Dec (for the hackathon)

While I was building rhooms, the CoinGecko × Superteam Long Tail hackathon gave me two ideas. The first was to open
it up to others: a saved space for your progress and a shared chat, with the blockchain as the key to get in. Connect
your wallet and your rhoom opens on any device. Until then, a rhoom lived only in your browser: clear it and your
progress was gone. A normal login would have meant collecting emails. A wallet and a $1 mint solve both: they prove
the rhoom is yours, with nothing to sign up for.

The second was to let CoinGecko's API power the ambience, bringing the live market into the rhoom through what you
see and hear. The rhoom's ambient sky and sound were a natural pairing for CoinGecko's comprehensive market data.

Rhooms itself (the rhoom, the galaxy voyages, the sound) existed before 1 Dec. Cloudflare's deploy history shows the
last pre-hackathon deploy on 13 Nov 2026 (version 51b45800); that version has no wallet or Solana code. Everything below is new, and lives in its own files:

- **Wallet sign-in** (from 3 Dec): sign a message with Phantom, Solflare or Backpack; free, moves nothing.
  `server/src/wallet.js`
- **Global comms** (8 Dec): one live chat for every rhoom online; anyone can read, only minted rhooms can talk.
  Journeys stay out of it: the only news it carries is a rhoom finding a titan first. `server/src/index.js` (Comms)
- **The mint** (9 Dec): 10,000 rhooms at $1 on a Metaplex Core Candy Machine, paid in USDC or SOL, straight to the
  treasury, 0% royalties. `chain/`, `server/src/mint.js`
- **Pay with any token** (9 Dec): pay the $1 in any Solana token: priced and checked with CoinGecko, swapped to
  exactly 1 USDC through Jupiter, then minted. `server/src/pay.js`
- **Rhoom save**: a minted rhoom's progress (log, rhoom, sound) is kept under its number on the server, so it
  opens with everything on any device once the wallet is connected. `server/src/index.js` (Reaches, `/save/`)
- **Market weather**: the sky reads the crypto market live from CoinGecko, as ambience and as a quiet
  market report (see below). `server/src/weather.js`, `server/src/index.js` (Reaches, `wx`), `rhooms-room.html`
  (`Wx`, `WxPanel`)
- **Market pings and cascades** (10 Dec): big BTC, ETH and SOL trades and leverage cascades, read every minute
  and played in every open rhoom (see below). `server/src/market.js`, `server/src/index.js` (Comms, `market`),
  `kit/voyage.js` (`Pings.trade`, `Pings.cascade`, and `Pings.ear` for sound only in a hidden tab),
  `rhooms-room.html` (`Market`, `#mkt`)
- **The Solana pulse** (11 Dec): the sky's stars follow how busy Solana is, read once a minute from the chain
  itself (see How Solana is used). `server/src/chain.js`, `server/src/index.js` (Comms, `chain`), `kit/voyage.js`
  (`Chain`)
- **Live space weather** (12 Dec): Earth's magnetic field and the sun from NOAA SWPC, read once a minute and shown
  beside the market (Kp, the G scale, the forecast, solar wind, X-rays); with a volatile market, a Kp of 4 or more
  flashes the aurora (see Live space weather). `server/src/spacewx.js`, `server/src/index.js` (Comms, `space`),
  `rhooms-room.html` (`Flash`, `RH_SW`, `#swMod`)
- **Bitcoin and Ethereum beside Solana** (13 Dec): the market report's NETWORKS block adds Bitcoin's next-block fee
  (mempool.space) and Ethereum's gas (Etherscan), each read once a minute against its own last six hours, like the
  Solana pulse. They are readings only: the market's level stays a read of prices. Each new Bitcoin block also rings
  in every rhoom as one gold ping with its own bell and a line in the corner. `server/src/nets.js`,
  `server/src/index.js` (Comms, `nets`), `kit/voyage.js` (`Pings.block`, `Snd.toll`), `rhooms-room.html`
  (`WxPanel`, `Market.block`)
- **Open interest in the market report** (15 Dec): under the coins, each coin's leveraged positions over the last
  24 hours (open interest counted in coins, the price's own effect taken out), on one scale for BTC, ETH and SOL, with
  the hour's change beside it (red past the cascade line) and each cascade as a dot. Read from
  [`/oi`](https://rhooms.rhooms-server.workers.dev/oi), the server's own minute log in 15-minute steps.
  `server/src/index.js` (Comms, `oiDay`), `rhooms-room.html` (`WxPanel`, `Oi`)
- **Coming next, not in this submission:** your Solana NFT collections shown inside your rhoom.

## How Coingecko API is used

CoinGecko does three jobs in rhooms. It decides how a rhoom can be paid for, it sets the market weather of the galaxy
around you while you work, and it sends the market's big moments into your rhoom as light and sound.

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

### 2. Market weather: the market, read as sky

Rhooms is built for people who work in web3, and they keep one eye on the market all day. That usually means a
chart open in another tab, which breaks the focus rhooms is there to protect. Market weather lets the sky do it
instead: the galaxy around your rhoom follows the crypto market, read live from CoinGecko. In the app it is labelled
LIVE MARKET CONDITIONS.

It works on two levels:

- **As ambience.** A quiet market leaves the galaxy its usual calm navy. When prices move, auroras roll in across
  the whole sky: green, blue and violet as the market rises; red as it falls, with the galaxy darkening toward
  black. Stars flicker more and shooting stars come more often. Every change eases in over a minute or so, never
  snapping, and the weather rests while you're on a journey, so it only shows at idle and on breaks.
- **As a market reading.** The readout in the bottom-left corner says, for example, `LIVE MARKET CONDITIONS VOLATILE ↓`, with
  the arrow green when the market is rising and red when it is falling. Clicking it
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
   | volatile | 0.67 and above | about 2.7% in an hour, or swings 2.75 times their usual size |

The rhoom turns mood and energy into sky. Aurora strength rises with energy, starting a little before "restless"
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

### 3. Market pings: big trades and cascades

The market weather moves slowly, over minutes and hours. The market's sharp moments come into the rhoom as they happen.
A big buy of BTC, ETH or SOL flies into your rhoom as a strong green light, its note gliding up; a big sell comes in
red, its note gliding down. Each one is typed into a short list above the LIVE MARKET CONDITIONS readout: `BUY ▲ $250K BTC 40S
AGO`. The list keeps five lines at full strength, fades the next three and lets the rest go. The bigger the trade,
the bigger the light and the deeper the sound. Pings come on journeys too, and the rhoom's own random pings keep
playing alongside in other colours, so the two are easy to tell apart.

The sound matters as much as the light. While I work, I can hear when something big is happening in the market,
as it happens. Trade and cascade sounds let you feel the market in real time, without watching the candles: you
just know when a lot is going on. Rhooms follows that idea, made calm enough to work to. Most of the time during a
session I'm in another tab, so when the rhoom's tab is hidden the pings keep coming by ear alone: the same glides and
cascades, no light, and the lines are waiting in the corner when I come back.

When leveraged positions close fast across the market, a **cascade** sweeps through the rhoom: a long run of
pings, a rumble that builds, a crash of light, and the sky thrown into a storm for a couple of minutes. One line
tells it: `CASCADE ▼ BTC LONGS CLOSING FAST OI −3.6% 1H $1.2B CLOSED` (or `SQUEEZE ▲`, when shorts are closing as
the price runs up). The dollar figure counts up as the pings land: it is the positions that closed in that hour, at
today's price. "Closing fast" rather than "liquidated": the data shows positions closing, not why. In a move this
sharp most of it is liquidations, but some traders close on their own.

Some people find this distracting, so the room module has a **market reactive** switch (on by default). It turns off
pings and cascades; the slow market weather in the sky stays.

#### What it reads

| Endpoint | Used for |
|---|---|
| `/onchain/networks/solana/pools/{pool}/trades` (the main SOL/USDC pool) | SOL trades of $20k and up |
| `/onchain/networks/eth/tokens/{WETH}/trades` | ETH trades of $100k and up, in every Ethereum pool |
| `/onchain/networks/eth/tokens/{WBTC}/trades` and `.../{cbBTC}/trades` | BTC trades of $100k and up |
| `/derivatives/underlyings` | each coin's open interest, its change over the hour, and price: the cascades |

All trade calls use `trade_volume_in_usd_greater_than`, so only big trades come back.

#### How a trade becomes a ping

`server/src/market.js`:

1. **Which way.** CoinGecko's buy/sell label is about the pool's first token, which for ETH and BTC is often not the
   coin. So the side is worked out from what moved: the coin coming out of the pool is a buy, the coin going in is a
   sell.
2. **Bots out.** Much of the biggest on-chain volume is bots, not people. A transaction that buys and sells the coin
   in one go (a route through it, an arbitrage) is dropped, and so is a buy and a sell of the same size (within 3%)
   less than 90 seconds apart (a sandwich, a round trip). For ETH this removes about 85% of trades over $250k, which
   is why ETH starts at $100k: about 115 real ETH trades a day remain.
3. **Only news.** A trade is sent once, and only if it happened in the last five minutes.
4. **Size.** Each coin has three sizes, set so each coin pings at a similar rate:

   | Coin | Ping | Big | Whale |
   |---|---|---|---|
   | SOL | $20k | $50k | $100k |
   | ETH | $100k | $250k | $500k |
   | BTC | $100k | $250k | $500k |

5. **In real time, honestly.** Each rhoom plays the minute's trades in the order they happened, spaced as they
   happened, and each line says how long ago the trade was. CoinGecko's on-chain trades arrive 20 to 80 seconds
   after the block, so a trade usually lands under two minutes after it happened. At most ten play a minute (the
   biggest are kept). In a hidden tab they play as sound only, as they happen.

#### How a cascade is called

Open interest is the total value of every leveraged futures position open on a coin. When prices move hard,
positions are force-closed (liquidated) and open interest falls fast while the price keeps running.

CoinGecko gives open interest in dollars, and a falling price shrinks that figure even when nobody closes anything.
So the price's own effect is taken out first, leaving open interest counted in coins, the positions themselves:

`positions change = (1 + open interest change) / (1 + price change) − 1`

A cascade is called when, for one coin:

- positions have fallen **1.5% or more in the last hour**, and
- the price has moved **1% or more in the same hour**.

On 14 Dec, ETH fell 3.2% in an hour and its open interest in dollars fell 1.9%, but its positions had actually grown
1.3%: a sharp drop, not a cascade, and it is no longer called one. That morning BTC's dollar figure fell 4.6% on a 1%
price drop: positions down 3.6%, about $1.2B closed, a real cascade.

Price down means longs closing (`CASCADE ▼`, red); price up means shorts (`SQUEEZE ▲`, green). That coin then
rests for 3 hours. The hour's price move comes from the minute-by-minute prices the server keeps, or from the
market weather reading until it has an hour of them. Open interest is logged for two weeks (every minute while a rhoom
is open, every 5 minutes when none is), with each
cascade called, at [`/market`](https://rhooms.rhooms-server.workers.dev/market), so the line can be tuned on real data.

The same log is drawn in the market report, under the coins: each coin's positions over the last 24 hours, so you
can see leverage build through the day and the cliff when it is flushed, with the hour's change beside it, red once
it passes the cascade line. It reads [`/oi`](https://rhooms.rhooms-server.workers.dev/oi), worked out at most every
15 minutes, so a full day of chart costs the server one stored row, and CoinGecko nothing extra.

#### One feed for everyone

Rooms never call CoinGecko for this either. The Durable Object that runs the global comms, which every open rhoom
is already connected to, reads the market once a minute and sends what it found to every rhoom over that
connection. It only reads while at least one rhoom is open. That is 5 calls a minute, at most about 223,000 a
month, plus the market weather's 35,000: under 260,000 of the plan's 500,000, however many rhooms are open. On
CoinGecko's free Demo plan (10,000 a month), it would read once every 30 minutes from one source, without cascades.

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
- **The Solana pulse: the sky follows the chain.** Once a minute, while any rhoom is open, the server asks Solana
  how many transactions it has handled, minute by minute, over the last six hours (`getRecentPerformanceSamples`,
  user transactions only, votes left out). It sets the last 10 minutes against the median of those six hours,
  and sends that one number to every rhoom. 1 is an ordinary hour. As it climbs, the stars in the sky twinkle
  faster and harder; from 1.3 (a third busier than usual), waves of light roll across them, more often the busier
  it gets. Solana is mostly flat with short bursts of madness, so most of the time the sky is calm, and when it
  isn't, you can see it from the corner of your eye. Measuring against the last six hours means it follows the time
  of day and Solana's own growth (from about 800 transactions a second in early 2024 to about 1,800 in late 2026)
  without any tuning. It eases over a minute and a half, rests during a focus trip like the market weather, and
  turns off with the room module's market reactive switch. One standard RPC call a minute, shared by every rhoom,
  so at most about 43,000 a month. `server/src/chain.js`, `kit/voyage.js` (`Chain`); readings logged at
  [`/market`](https://rhooms.rhooms-server.workers.dev/market) (`chain`).

On-chain (mainnet):

| | Address |
|---|---|
| Collection | [`Ed7Zk4rB5hdna5sYVEXyXqDsxuPJpq1XW9b3cgRTVYHx`](https://solscan.io/account/Ed7Zk4rB5hdna5sYVEXyXqDsxuPJpq1XW9b3cgRTVYHx) |
| Candy Machine | [`C4iQzABMF4pZGF5chG4GP4vwQEddtXKhiQgiZG55jN8E`](https://solscan.io/account/C4iQzABMF4pZGF5chG4GP4vwQEddtXKhiQgiZG55jN8E) |
| Treasury | [`JA89UrtbhWxV9C2vAYunnjxm1CniDwhQnU8ZtrfyJypx`](https://solscan.io/account/JA89UrtbhWxV9C2vAYunnjxm1CniDwhQnU8ZtrfyJypx) |

### Connecting your wallet safely

Rhooms asks your wallet for very little, and the page checks everything before your wallet sees it.

- **Signing in is a message, not a transaction.** The text says which wallet and when, and that it costs nothing
  and moves nothing. The page signs only that exact text, for the wallet you connected.
- **The only transaction is the $1 mint** (with "any token", a Jupiter swap into exactly 1 USDC comes first). The
  price and where it goes are fixed on chain by the Candy Guard, and your wallet shows the balance change before
  you approve.
- **Rhooms never asks for permission to spend.** No token approvals and no delegates, so nothing can be taken
  from your wallet later.
- **Every transaction is checked in the page first.** Before it reaches your wallet, the page reads it and allows
  only the fee settings, the rhooms mint on the rhooms Candy Machine, Jupiter, and the standard steps that wrap SOL
  into your own account and back. The fee must be paid by your own wallet and capped. A transaction with anything
  else (an approval, a transfer to someone else, a different payer, a large fee) is stopped and nothing is paid.
  `rhooms-room.html` (`vet`)
- **The page runs only its own code.** A content security policy allows the page's own scripts (by their
  fingerprints) and files from its own server, so injected code can't run or show you a fake transaction.
  Rhooms loads no third-party scripts, and three.js is served from rhooms' own server. The page can't be embedded
  in another site. `server/src/index.js` (`guard`)
- **Sign out any time.** Click your address in the name pill, then disconnect: the sign-in is forgotten, the
  wallet is told to disconnect, and you're back at the door.
- **Rate limits and checks on the server.** Sign-in passes are verified in constant time, and comms names and
  titles are kept as plain text. The routes that cost something are rate-limited per visitor.

## Live space weather

Real space weather, read from NOAA's Space Weather Prediction Center (SWPC), which publishes it as open data. It is
the same data sites like SpaceWeatherLive show. In the app it is labelled LIVE SPACE WEATHER, under the market's
readout, and every view of it carries "space weather data from NOAA SWPC".

#### What it reads

| Reading | What it is | NOAA feed |
|---|---|---|
| **Kp now** | How disturbed Earth's magnetic field is, 0 to 9 | `json/planetary_k_index_1m.json` (1-minute estimate) |
| **Kp forecast** | The past days in 3-hour steps, and NOAA's forecast for the next three | `products/noaa-planetary-k-index-forecast.json` |
| **Solar wind** | Its speed and the direction of its magnetic field (Bz) over the last day | `json/rtsw/rtsw_wind_1m.json`, `json/rtsw/rtsw_mag_1m.json` |
| **X-rays** | The sun's X-ray output over the last day, and the latest flare's class | `json/goes/primary/xrays-1-day.json`, `json/goes/primary/xray-flares-latest.json` |
| **NOAA scales** | Today's G (geomagnetic storm), S (solar radiation) and R (radio blackout) levels | `products/noaa-scales.json` |

#### Kp and the G scale

Below Kp 5 there is no storm: the readout says QUIET (Kp 0 to 3) or ACTIVE (Kp 4). From Kp 5 it leads with NOAA's
G scale, which comes straight from Kp:

| Kp | NOAA | Readout |
|---|---|---|
| 5 | G1, minor storm | `G1 STORM · KP 5.0` |
| 6 | G2, moderate | `G2 STORM` |
| 7 | G3, strong | `G3 STORM` |
| 8 to 9- | G4, severe | `G4 STORM` |
| 9 | G5, extreme | `G5 STORM` |

"Storm" is kept for space weather; the market's top level reads VOLATILE, so the two are never confused.

#### Storm flashes

The flashes need both readings at once: a **volatile** market and Earth's field at least **active** (Kp 4). A
calm or restless market gets none, whatever the Kp; a quiet field gets none, however wild the market. Kp sets how
much:

| Kp | Flashes, on average |
|---|---|
| 4 (active) | about 2 a minute, mostly far and faint, with long lulls |
| 5 (G1) | about 3 a minute |
| 6 (G2) | about 5 a minute |
| 7 (G3) | about 8 a minute |
| 8 (G4) | about 16 a minute, more of them close and bright |

They come in short spells, sometimes two or three close together, then nothing for a while: never a steady beat.
Each one lights the aurora from within, in its own colours, and fades. They're silent, and like the rest of the sky
they rest while you're on a journey.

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

Open http://localhost:8787 and choose **open a rhoom**. The rhoom, the galaxy, journeys, sound and the log all work
with no keys at all. Each key in `.dev.vars` switches on more:

| Key | Switches on |
|---|---|
| `AUTH_SECRET` | wallet sign-in (any long random string, e.g. `openssl rand -hex 32`) |
| `SOLANA_RPC` | minting, rhoom ownership checks, rhoom save, the Solana pulse (a Solana RPC with DAS, e.g. Helius) |
| `COINGECKO_KEY` | market weather, market pings and paying with any token (a paid CoinGecko API key: the code uses `pro-api.coingecko.com`) |
| `ETHERSCAN_KEY` | Ethereum's gas line from Etherscan (a free key); without it, the line reads a public Ethereum node instead |

Live space weather (NOAA) and Bitcoin's line (mempool.space) need no key.

`server/wrangler.jsonc` points at the live mainnet collection and Candy Machine (public addresses), so a mint made
from a local copy is a real $1 mint into the rhooms collection, paid to its treasury.

## Credits and data attribution

- **Built by** [@defikid](https://x.com/defikid)
- **Powered by** [Solana](https://solana.com)
- **Data by** [CoinGecko](https://www.coingecko.com/en/api)
- **Space weather data from** the [NOAA Space Weather Prediction Center](https://www.swpc.noaa.gov) (SWPC)
- **Network data from** [mempool.space](https://mempool.space) (Bitcoin), [Etherscan](https://etherscan.io)
  (Ethereum: "Powered by Etherscan.io APIs") and [Helius](https://helius.dev) (Solana RPC)
- **Built on** [three.js](https://threejs.org)
- Also built with [Metaplex Core](https://developers.metaplex.com/core) and Core Candy Machine,
  [Jupiter](https://jup.ag) for swaps, [Helius](https://helius.dev) for Solana RPC,
  [Cloudflare Workers](https://workers.cloudflare.com) and Durable Objects, and the
  [Kanit](https://fonts.google.com/specimen/Kanit) typeface.

CoinGecko is credited wherever its data appears in the app:

- **The credits** on the opening screen and in the "what is rhooms?" card: "data by CoinGecko", with its logo.
- **Paying with any token**: "prices and checks · data by CoinGecko".
- **The market weather report** (LIVE MARKET CONDITIONS in the app): "market price data powered by CoinGecko".

NOAA SWPC is credited at the foot of the space weather report (LIVE SPACE WEATHER in the app): "space weather data
from NOAA SWPC", linking to swpc.noaa.gov.

In the market report's NETWORKS block, each network names its source under its own line, linked: "solana data via
helius rpc", "bitcoin data from mempool.space" and "powered by etherscan.io apis" (or "ethereum data from a public
node" when it is read without the Etherscan key).

## Rights

© 2026 defikid. All rights reserved. Shared for the hackathon review: you may clone and run it to review it, but it
is not licensed for reuse.
