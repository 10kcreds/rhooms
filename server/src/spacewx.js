/* src/spacewx.js — live space weather (12 Dec 2026): Earth's magnetic field and the sun, from NOAA's Space Weather
   Prediction Center (services.swpc.noaa.gov: open data, no key). Read once a minute on the Comms alarm, only while a
   rhoom is open, and sent to every rhoom as one small reading:
     kp      the 1-minute estimated Kp now (0..9); from 5 it is a storm on NOAA's G scale (G1 = 5 .. G5 = 9)
     fc      Kp in 3-hour steps: the last two days observed, then NOAA's forecast for the next three (pred: true)
     wind    the solar wind's speed now (km/s) and over the last day in 10-minute steps; bz its field (nT), now
     xr      the sun's X-rays (GOES, 0.1-0.8 nm, W/m²) over the last day, the peak of each 10 minutes
     xNow    the X-ray class now; flare the latest flare's peak class and time
     scales  NOAA's G / S / R levels today
   The room shows it as LIVE SPACE WEATHER, and with a volatile market a Kp of 4 or more flashes the aurora. */
const N = "https://services.swpc.noaa.gov/";
const T = s => new Date(/Z$/.test(s) ? s : s + "Z").getTime();

async function get(path) {
  const r = await fetch(N + path, { headers: { accept: "application/json" }, cf: { cacheTtl: 30 } });
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
}

export async function readSpace() {
  const [k1, fc, wd, mg, xr, fl, sc] = await Promise.all([
    get("json/planetary_k_index_1m.json"), get("products/noaa-planetary-k-index-forecast.json"),
    get("json/rtsw/rtsw_wind_1m.json"), get("json/rtsw/rtsw_mag_1m.json"), get("json/goes/primary/xrays-1-day.json"),
    get("json/goes/primary/xray-flares-latest.json").catch(() => []), get("products/noaa-scales.json").catch(() => ({}))
  ]);
  const now = Date.now(), last = k1 && k1[k1.length - 1];
  const kp = last && Number(last.estimated_kp);
  if (!isFinite(kp)) return null;
  /* the solar wind: the spacecraft NOAA is using now ("active"), in 10-minute steps */
  const step = (rows, key) => {
    const b = new Map();
    for (const r of rows || []) { if (!r.active || r[key] == null) continue; const t = T(r.time_tag), k = Math.floor(t / 6e5);
      const o = b.get(k) || { t: k * 6e5 + 3e5, s: 0, n: 0 }; o.s += r[key]; o.n++; b.set(k, o); }
    return [...b.values()].sort((a, c) => a.t - c.t).filter(o => o.t > now - 864e5).map(o => [o.t, Math.round(o.s / o.n * 10) / 10]);
  };
  const ws = step(wd, "proton_speed"), bz = step(mg, "bz_gsm");
  const xs = (xr || []).filter(r => r.energy === "0.1-0.8nm" && r.flux > 0).map(r => [T(r.time_tag), r.flux]);
  const x10 = new Map();
  for (const [t, v] of xs) { const k = Math.floor(t / 6e5); x10.set(k, Math.max(x10.get(k) || 0, v)); }
  const f = (fl && fl[0]) || {}, s0 = (sc && sc["0"]) || {};
  return {
    at: now, kp: Math.round(kp * 100) / 100,
    fc: (fc || []).map(r => [T(r.time_tag), Number(r.kp), r.observed !== "observed" ? 1 : 0]).filter(r => isFinite(r[1]) && r[0] > now - 50 * 36e5),
    wind: ws.length ? { v: ws[ws.length - 1][1], h: ws } : null,
    bz: bz.length ? bz[bz.length - 1][1] : null,
    xr: [...x10.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => [k * 6e5, Number(v.toPrecision(3))]),
    xNow: f.current_class || null, flare: f.max_class ? { c: f.max_class, t: T(f.max_time) } : null,
    scales: { G: +(s0.G && s0.G.Scale) || 0, S: +(s0.S && s0.S.Scale) || 0, R: +(s0.R && s0.R.Scale) || 0 }
  };
}
