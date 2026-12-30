# AJS NIFTY AI PRO — Verification Report

- `node --check server.js`: PASS
- `node --check public/nifty-dashboard.js`: PASS
- `npm run test:all`: PASS
- Safety/logic suite: 60 tests passed, 0 failed
- Guard suite: 13 tests passed, 0 failed
- NIFTY-only dashboard test confirms the visible page contains NIFTY data modules only and no stock/Bank Nifty panels.

These are local code and safety tests. They do not certify a live Upstox connection, current exchange data, or broker execution. The dashboard does not place orders.


## MCX Commodity Extension (29 Dec 2026)
- Added dynamically resolved nearest active MCX futures for CRUDEOIL and NATURALGAS.
- Added Natural Gas selector and live market-watch tile.
- Both commodities use existing Upstox V3 WebSocket LTP and 5m/15m candle analysis.
- Commodity view uses BUY BIAS / SELL BIAS scores; NSE option-chain and NSE opening-range panels are hidden.
- Paper-only behavior retained; live order execution remains disabled.
- Verification: `npm run test:all` passed (61 safety tests + 13 guard tests); Node syntax checks passed.


## Upstox Authentication / MCX Retry Correction (29 Dec 2026)
- Invalid/expired Upstox token now changes live-feed state to `INVALID TOKEN` with a clear Settings instruction.
- Automatic WebSocket retries are paused for HTTP 401/403 and invalid-token responses, preventing repeated API calls/log spam.
- A newly verified token resets reconnect backoff and starts a fresh WebSocket connection.
- MCX commodity contract resolution no longer deletes a previously resolved instrument key when the failure is authentication-related.
- Main dashboard connection pill distinguishes `INVALID TOKEN` from `UPSTOX TOKEN SET`.
- Validation: Node syntax checks passed; `npm run test:all` passed (61 safety tests and 13 guard tests).


## Dashboard Layout / Indicator / ORB / OI Revision (29 Dec 2026)
- Instrument selectors and live market strip now use the requested 5 + 5 order: NIFTY 50, BANK NIFTY, ICICI BANK, AXIS BANK, HDFC BANK / RELIANCE, BAJAJ FINANCE, BHARTI AIRTEL, CRUDE OIL, NATURAL GAS.
- Added BANKNIFTY and HDFCBANK instrument keys.
- Both strips use technical CALL/PUT score classes: >=70 CALL green, >=70 PUT red, below 70 yellow, 100 blue; all ten instruments' scores refresh every five minutes.
- Removed India VIX and ORB Trade Status.
- Changed ORB to 30-minute opening range (09:15–09:45 IST), with centered live LTP, low/high distances and 1R/2R extension levels.
- OI cards show total CALL/PUT OI across the nearest-expiry chain and PUT minus CALL OI; OI refresh is throttled to five minutes.
- ATM ±2 chain now shows CALL OI, PUT OI and OI-based support/resistance; per-strike change-in-OI columns removed.
- Added OI-flow classification: Long Build Up, Short Build Up, Short Covering, Long Unwinding (after a valid prior snapshot).
- Price range now shows only previous-day Low/High (red) and today Low/High (green).
- Technical table ordered RSI, Supertrend, VWAP, EMA 9, EMA 20, EMA 50, 15M Momentum, Volume, Trend, Final Status.
- Validation: JavaScript syntax checks passed; `npm run test:all` passed (61 safety tests + 13 guard tests).


## Follow-up Corrections (29 Dec 2026)
- MCX Crude Oil and Natural Gas contract resolution now retries on demand when an instrument key is missing, searches alternate Upstox instrument names, and no longer blocks the NSE market WebSocket if an MCX contract search fails.
- The 5-minute EMA 9 / EMA 20 signal now uses a strict +0.05% / -0.05% threshold, and its actual EMA values and signal are rendered in the dashboard.
- Reworked the 30-minute ORB into symmetric Low/Distance and High/Distance cards beside the centered live LTP.
- R1/R2 stay yellow WAIT until two consecutive completed 5-minute candles confirm a range break and the corresponding CALL/PUT score is above 50. Targets are generated only on confirmed direction.
- Added four source-level regression tests for MCX resolution, EMA thresholds, ORB confirmation and ORB layout.
- Validation: `npm run test:all` passed (65 safety tests + 13 guard tests, including 4 new dashboard-correction tests).


## Price Range LTP Position Update (29 Dec 2026)
- Previous-day price range strip uses a pale yellow background.
- Today's price range strip uses a pale blue background.
- Both strips display current selected-instrument LTP.
- Both strips report INSIDE RANGE with distance to nearest edge, ABOVE HIGH with points above, or BELOW LOW with points below.
- Range position updates on live WebSocket LTP ticks as well as normal dashboard refresh.
- Validation: JavaScript syntax checks passed; `npm run test:all` passed (65 safety tests + 13 guard tests).


## MCX Crude Oil / Natural Gas ATM ±2 Option OI Integration (29 Dec 2026)
- MCX option-chain panels and ATM premium panel are now visible for Crude Oil and Natural Gas; only the NSE-specific ORB panel remains hidden for commodities.
- MCX uses Upstox Option Contracts API to discover CE/PE contracts for the resolved active futures key, then Full Market Quotes API (batched, up to 450 keys per request) to retrieve option LTP and OI.
- Builds nearest-expiry synthetic option chain around futures LTP: ATM ±2 strikes, total CE OI, total PE OI, PCR, ATM CE/PE premium and support/resistance OI rows.
- The regular Upstox Put/Call Option Chain endpoint is not called for MCX because Upstox documents it as unavailable for MCX.
- MCX option API errors now appear in the OI table/status rather than silently showing blank values.
- Validation: JavaScript syntax checks passed; `npm run test:all` passed (67 safety tests + 13 guard tests).


## Continuous Live LTP Update (29 Dec 2026)
- Browser display now applies every incoming Upstox V3 WebSocket tick immediately; no 5-second front-end LTP polling throttle.
- Live market-strip tiles update on every tick, including when the broker quote has no close-price field.
- Selected-instrument LTP and last-updated time update on each tick.
- Cached `/api/market-summary/:id` responses are overlaid with the newest in-memory WebSocket LTP so a 5-second summary cache cannot return a stale price.
- SSE stream sends 15-second keep-alive comments to reduce idle proxy/browser disconnects.
- Validation: JavaScript syntax checks passed; `npm run test:all` passed (68 safety tests + 13 guard tests).


## MCX OI / Option Chain + Tick Streaming Repair (29 Dec 2026)
- Fixed MCX full-quote matching to join each option contract by Upstox's canonical `instrument_token` (the instrument key), before symbol/exchange-token fallbacks. This addresses the previous mismatch between `instrument_key` and numeric `exchange_token`.
- Relaxed the MCX option contract identity filter safely: a contract must match the Crude Oil/Natural Gas symbol or explicitly reference the resolved underlying futures key.
- The MCX OI endpoint now reports a clear broker entitlement/quote-matching error instead of silently returning an all-empty chain.
- Subscribes ATM ±2 CE/PE contracts (10 option keys per selected commodity) to Upstox V3 `option_chain` WebSocket mode.
- Live MCX option premium and per-strike OI ticks update the option chain in the browser as soon as Upstox sends each tick. Aggregate all-strike OI remains based on the broker full-quote snapshot.
- Option-chain subscriptions are restored after WebSocket reconnect.
- Underlying MCX futures LTP remains push-driven through Upstox V3 LTPC and SSE; no sub-second polling loop is used.
- Validation: JavaScript syntax checks passed; `npm run test:all` passed (70 dashboard/safety tests + 13 guard tests).


## Top Selector Strip / Scroll Behaviour Correction (29 Dec 2026)
- The top blue header containing the white instrument selector now remains sticky at the top while scrolling.
- The lower white LIVE MARKET WATCH strip is no longer sticky and scrolls away with page content.
- Every instrument selector button displays that instrument's latest available LTP; the active/selected instrument is visually emphasized and its price updates immediately on incoming WebSocket ticks.
- Validation: JavaScript syntax checks passed; `npm run test:all` passed (72 dashboard/safety tests + 13 guard tests).


## Price Range + OI Visual Priority Update (29 Dec 2026)
- LOW values now use bold red text and HIGH values use bold green text.
- Both previous-day and today's range strips continue to show LTP.
- When LTP is inside the range, only the nearest boundary distance is shown (distance to LOW or distance to HIGH).
- Outside the range, status explicitly reads LOW SIDE RANGE BREAK or HIGH SIDE RANGE BREAK and shows points beyond the boundary.
- Highest CALL OI strike is marked with bold red `R` (resistance); highest PUT OI strike is marked with bold green `S` (support).
- The side with greater aggregate OI receives a pulsing highlight; reduced-motion preference disables animation.
- Validation: JS syntax checks passed; `npm run test:all` passed (74 dashboard/safety tests + 13 guard tests).


## Five-page mobile navigation build
- Added five mobile pages with swipe-left/right navigation and Back/Next + page dots.
- Grouped existing dashboard sections without changing their IDs or data-rendering logic.
- Desktop layout uses display-contents so the existing full dashboard remains visible.
- JavaScript syntax checks: passed (server.js, nifty-dashboard.js, mobile-pages.js, app.js).
- Existing automated tests: 74 dashboard tests + 13 safety/guard tests = 87 passed, 0 failed.
- Note: live broker data still requires a valid Upstox token and the relevant market-data permissions.


## Per-strike OI flow visual update
- CALL OI values red; PUT OI values green.
- Per strike, higher-OI side receives a blinking border.
- Per-strike OI change uses server-provided callOiChange / putOiChange: positive = +++++, negative = -----, with numeric delta.
- First snapshot / unavailable delta displays WAIT; no fabricated direction.


## Browser not-responding / periodic refresh load fix
- Changed all-instrument score refresh from a simultaneous Promise.all fan-out (20 candle requests) to two bounded workers, processing one instrument at a time per worker.
- Deferred initial all-instrument score refresh by 45 seconds and moved its periodic cadence from 5 minutes to 7 minutes, separating it from the 5-minute option-chain refresh.
- Background tabs skip score refresh and periodic market refresh calls.
- Existing request overlap guard remains active.
- JavaScript syntax checks passed; full automated suite: 87 passed, 0 failed.


## Browser freeze follow-up hardening (30 Dec 2026)
- Screenshot showed Chrome loading indicator on localhost:3000, consistent with a request remaining pending; no Chrome "Aw, Snap" dialog was visible.
- Added AbortController request timeouts: 12s for normal dashboard API calls and 20s for option-chain calls. Timed-out requests now fail visibly and release the refresh lock instead of remaining pending indefinitely.
- Market strip refresh now has a single-flight guard and only 3 concurrent workers, rather than 10 simultaneous market-summary requests.
- Reduced refresh frequency: selected dashboard 45s, market strip 60s, all-instrument score refresh 10 minutes.
- JavaScript syntax checks passed; automated suite: 87 passed, 0 failed.


## Full audit and startup correction
- ZIP integrity check passed (no corrupt archive entries).
- All 74 dashboard/safety tests and 13 guard tests passed (87 total).
- JavaScript syntax checks passed, including the five-page navigation script.
- Windows startup now uses `npm ci` from the lockfile, runs code checks, waits for `/api/status` to respond, and only then opens the browser.
- Runtime limitation during this audit: the ZIP intentionally excludes `node_modules`; the server cannot be started until packages are installed. The startup BAT now performs this first-time installation automatically. Upstox live-feed behaviour cannot be verified without the user's token and account permissions.


## Recurring 5-minute freeze targeted fix
- Root cause found in frontend refresh logic: option-chain refresh was scheduled every 5 minutes based on the last SUCCESS timestamp only. If Upstox rejected or timed out, `lastOiFetchAt` stayed unchanged, so each 45-second dashboard refresh retried the same expensive option-chain call.
- Added `lastOiAttemptAt` cooldown: a failed attempt is now throttled for 5 minutes too, rather than retried every 45 seconds. Instrument changes reset the cooldown.
- Batched ATM±2 option tick DOM rendering to at most one full table render per 350ms during tick bursts.
- Updated the existing regression assertion and added two dedicated hang-resilience tests.
- Full suite passed: 76 dashboard/safety tests + 13 guards + 2 new hang-resilience tests = 91 passed, 0 failed. Syntax checks passed.
- Live Upstox/browser stress test still requires the user's local token and Windows environment.


## Chrome Page Unresponsive screenshot follow-up
- Screenshot shows Chrome's **Page Unresponsive** dialog, which indicates the browser renderer/main thread is not processing events; this is different from a simple API request timeout.
- Identified a high-frequency UI workload: every incoming WebSocket market tick rebuilt the entire LIVE MARKET WATCH strip and all instrument selector buttons, and selected-instrument ticks also recalculated/rendered ORB/range UI immediately.
- Added 250ms coalescing for market-strip DOM rendering and selected-instrument UI updates. Incoming LTP values are still captured immediately; only expensive DOM updates are batched.
- Retained the previous failed-option-chain retry cooldown and option tick table batching.
- Full automated suite: 76 dashboard/safety + 13 guards + 3 hang-resilience = 92 passed, 0 failed. JavaScript syntax checks passed.
- This is a code-level mitigation based on the screenshot and source audit. Actual long-duration Chrome/Upstox stress testing still needs the user's Windows machine and valid live token.
