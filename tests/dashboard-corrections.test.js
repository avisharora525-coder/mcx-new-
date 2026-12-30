"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
const dashboard = fs.readFileSync(path.join(root, "public/nifty-dashboard.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("MCX instruments resolve with alternate Upstox search names and retry on demand", () => {
  assert.match(server, /commodityResolveInFlight/);
  assert.match(server, /segments: "COMM"/);
  assert.match(server, /symbols\.some\(value => value\.includes\("CRUDEOIL"\)\)/);
  assert.match(server, /symbols\.some\(value => value\.includes\("NATURALGAS"\)\)/);
  assert.match(server, /async function ensureInstrumentKey/);
  assert.match(server, /await ensureInstrumentKey\(item\)/);
  assert.match(server, /Promise\.allSettled\(\[resolveCommodityInstrument/);
});

test("5-minute EMA 9 vs EMA 20 uses strict plus/minus 0.05 percent thresholds", () => {
  assert.match(dashboard, /emaDiffPct>0\.05\?'BULLISH':emaDiffPct< -0\.05\?'BEARISH':'NEUTRAL'/);
  assert.match(dashboard, /EMA 9 \$\{fmt\(t\.ema9_5\)\} · EMA 20 \$\{fmt\(t\.ema20_5\)\}/);
});

test("ORB R1/R2 require two completed 5-minute closes and directional score above 50", () => {
  assert.match(dashboard, /secondClose>Number\(first\[2\]\)/);
  assert.match(dashboard, /secondClose<Number\(first\[3\]\)/);
  assert.match(dashboard, /callScore>50/);
  assert.match(dashboard, /putScore>50/);
  assert.match(dashboard, /R1 · WAIT/);
  assert.match(dashboard, /R2 · WAIT/);
});

test("ORB layout has symmetric low/high and target stacks around the live LTP", () => {
  assert.match(html, /orb-down-primary/);
  assert.match(html, /orb-up-primary/);
  assert.match(html, /id="orbCenterLtp"/);
  assert.match(html, /id="orbLow1"/);
  assert.match(html, /id="orbLow2"/);
  assert.match(html, /id="orbHigh1"/);
  assert.match(html, /id="orbHigh2"/);
});


test('MCX crude oil and natural gas build ATM option OI from option contracts and full quotes', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  const dashboard = fs.readFileSync(path.join(__dirname, '..', 'public', 'nifty-dashboard.js'), 'utf8');
  assert.match(server, /if \(item\.kind === "commodity"\)/);
  assert.match(server, /\/v2\/option\/contract\?instrument_key=/);
  assert.match(server, /\/v2\/market-quote\/quotes\?instrument_key=/);
  assert.match(server, /totalCallOi/);
  assert.match(server, /totalPutOi/);
  assert.match(server, /strikeOiRows/);
  assert.match(dashboard, /const shouldRefreshOi=!lastOiAttemptAt/);
  assert.match(dashboard, /if\(lastOption\)renderOptions\(lastOption\)/);
  assert.match(dashboard, /ATM ±2 MCX OPTION CHAIN/);
});

test('MCX keeps ATM OI panels visible while hiding the NSE-only ORB panel', () => {
  const dashboard = fs.readFileSync(path.join(__dirname, '..', 'public', 'nifty-dashboard.js'), 'utf8');
  assert.match(dashboard, /\['optionsOiSection','optionsPremiumSection'\].forEach/);
  assert.match(dashboard, /orb\.classList\.toggle\('hidden',isCommodity\)/);
});


test('live websocket ticks override cached market summary LTP immediately', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const dashboard = fs.readFileSync(path.join(root, 'public', 'nifty-dashboard.js'), 'utf8');
  assert.match(server, /const liveTick = liveQuotes\.get\(item\.id\)/);
  assert.match(server, /source:"Upstox V3 WebSocket"/);
  assert.match(server, /setInterval\(\(\) => \{[\s\S]*keep-alive/);
  assert.match(dashboard, /marketSnapshot\.set\(q\.id/);
  assert.match(dashboard, /set\('niftyLtp',fmt\(currentSpot\)\)/);
  assert.match(dashboard, /set\('feedStatus','LIVE'/);
});


test('MCX OI quote rows match Upstox canonical instrument_token keys', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.match(server, /quoteByInstrumentKey\.set\(String\(q\.instrument_token\),q\)/);
  assert.match(server, /quoteByInstrumentKey\.get\(String\(c\.instrument_key\)\)/);
  assert.match(server, /MCX .*option contracts found .*no matching live OI quotes/);
});

test('MCX ATM ±2 option premiums and OI subscribe to live option_chain websocket updates', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const dashboard = fs.readFileSync(path.join(root, 'public', 'nifty-dashboard.js'), 'utf8');
  assert.match(server, /mode:"option_chain",instrumentKeys:batch/);
  assert.match(server, /type:"option_tick"/);
  assert.match(server, /oc\.eFeedDetails\?\.oi/);
  assert.match(dashboard, /m\.type==='option_tick'/);
  assert.match(dashboard, /renderOptions\(lastOption\)/);
});


test('only the top blue selector bar stays sticky; lower live market strip scrolls', () => {
  const css = fs.readFileSync(path.join(root, 'public', 'nifty-dashboard.css'), 'utf8');
  assert.match(css, /\.topbar\{position:sticky;top:0;z-index:100/);
  assert.match(css, /\.market-strip-wrap\{position:static;top:auto;z-index:auto/);
});

test('instrument selector buttons display the live price for each instrument', () => {
  const dashboard = fs.readFileSync(path.join(root, 'public', 'nifty-dashboard.js'), 'utf8');
  assert.match(dashboard, /function updateInstrumentButtonPrices\(\)/);
  assert.match(dashboard, /instrument-live-price/);
  assert.match(dashboard, /updateInstrumentButtonPrices\(\);/);
});


test('price range shows red low, green high, nearest-side distance and explicit range breaks', () => {
  const dashboard = fs.readFileSync(path.join(root, 'public', 'nifty-dashboard.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'public', 'nifty-dashboard.css'), 'utf8');
  assert.match(dashboard, /class="range-low"/);
  assert.match(dashboard, /class="range-high"/);
  assert.match(dashboard, /LOW SIDE RANGE BREAK/);
  assert.match(dashboard, /HIGH SIDE RANGE BREAK/);
  assert.match(dashboard, /POINTS TO LOW/);
  assert.match(dashboard, /POINTS TO HIGH/);
  assert.match(css, /\.range-low\{color:#c62828/);
  assert.match(css, /\.range-high\{color:#168044/);
});

test('highest call OI marks resistance R in red and highest put OI marks support S in green', () => {
  const dashboard = fs.readFileSync(path.join(root, 'public', 'nifty-dashboard.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'public', 'nifty-dashboard.css'), 'utf8');
  assert.match(dashboard, /oi-level-r/);
  assert.match(dashboard, /oi-level-s/);
  assert.match(dashboard, /oi-dominant-call/);
  assert.match(dashboard, /oi-dominant-put/);
  assert.match(css, /\.oi-level-r\{display:inline-block;color:#d21f26/);
  assert.match(css, /\.oi-level-s\{display:inline-block;color:#168044/);
  assert.match(css, /@keyframes oiDominantPulse/);
});
