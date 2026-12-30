# AJS NIFTY AI PRO — NIFTY Only Data Dashboard

यह build केवल **NIFTY 50 Index और NIFTY Options** दिखाता है। इसमें कोई Bank Nifty या individual-stock dashboard नहीं है। UI data-only है; कोई order-placement control नहीं है। Paper mode server में ON और real orders OFF/fail-closed रहते हैं।

## Windows 11 पर चलाने का तरीका
1. ZIP को एक नए folder में पूरा Extract करें।
2. Node.js 18 या नया install होना चाहिए।
3. `START_AJS_TRADING.bat` पर double-click करें। पहली बार dependencies install होंगी और Chrome में `http://localhost:3000` खुलेगा।
4. Dashboard में **Settings** खोलें। अपना Upstox daily access token paste करके **Verify & Save** दबाएं। Token इस computer पर local credential file में save होता है; browser में वापस नहीं भेजा जाता।
5. Market feed connect होने पर NIFTY LTP live updates आएगा। अन्य market data server-side cache के साथ refresh होगा।

## Dashboard data
- NIFTY 50 LTP, daily change और trend
- CALL / PUT technical score (5 technical checks पर आधारित; जीत की probability नहीं)
- RSI(14), EMA 9/21/50, VWAP, 15-minute momentum और volume ratio
- Nearest expiry ATM CE/PE premium
- Nearest expiry aggregate CALL OI, PUT OI, PCR और available OI change snapshots
- ATM के आसपास पांच strikes का OI/ΔOI
- Previous-day और current-day Low / Medium / High range
- Previous-day OHLC से S3, S2, S1, Pivot, R1, R2, R3; India VIX context value

## Data limitations
- Upstox access token daily expire हो सकता है; नया token Settings में डालें।
- India VIX को Upstox के `NSE_INDEX|India VIX` instrument से अलग volatility context metric के रूप में fetch किया जाता है; unavailable होने पर field साफ तौर पर unavailable दिखाता है।
- OI change पहली snapshot पर उपलब्ध नहीं होता; अगली successful snapshot के बाद difference दिखेगा।
- Weekend/market holiday पर live ticks नहीं आएंगे; उपलब्ध historical data दिखाई दे सकता है।
- NIFTY 50 constituent breadth (50 कंपनियों का positive/neutral/negative count) इस NIFTY-only data view में शामिल नहीं है। इसे जोड़ने के लिए सभी constituents के verified instrument keys और quote feed अलग से configure करने होंगे।
- Data refresh is not guaranteed at a fixed exchange latency. A stale/missing value is shown as unavailable, never fabricated as zero.

## Security
- ZIP में कोई Upstox access token या `.env` शामिल नहीं है।
- `.upstox-credentials.json` local machine पर बनता है और `.gitignore` में है।
- Public deployment के लिए `NODE_ENV=production` और कम-से-कम 32-character random `AJS_API_KEY` आवश्यक है। Upstox token को server environment secret में रखें; public internet पर local Settings token route इस्तेमाल नहीं किया जा सकता।
- Real broker order placement disabled है। यह app market-data dashboard है, auto-trading system नहीं।

## Verification
`npm run check` और `npm run test:all` चलाएं। Tests code/safety checks हैं; ये Upstox live feed या आपके broker account की availability प्रमाणित नहीं करते।


## NIFTY + 5 Stocks Selector Update
Dashboard ke top bar se NIFTY 50, RELIANCE, ICICI BANK, AXIS BANK, BAJAJ FINANCE aur BHARTI AIRTEL select karein. Selected instrument ka LTP, 5-minute/15-minute technical analysis, RSI, VWAP, EMA, pivot, support/resistance aur score modules load honge. Option-chain, ATM premium aur OI panels selected NIFTY/F&O stock ke liye load hote hain; India VIX sirf NIFTY selection par dikhaya jata hai. Selection browser mein save rehta hai.

## EMA 9 vs EMA 20 confirmation (FINAL)
- Signal timeframe: 5-minute candles.
- Uses completed 5-minute candles only; the currently forming candle is ignored.
- Threshold: +0.03% or more = BULLISH (↗ green); -0.03% or less = BEARISH (↙ red).
- Two consecutive completed candles must agree; otherwise the display remains NEUTRAL (↔ yellow).
- This filter can reduce noisy signals but cannot eliminate false signals or guarantee profitable trades.


## MCX Crude Oil + Natural Gas support
- Instrument selector and LIVE MARKET WATCH now include **CRUDE OIL + NATURAL GAS (MCX)**.
- The server resolves the nearest active `CRUDEOIL` MCX FUT contract through the Upstox Instrument Search API after an Upstox token is available. The expiry-specific instrument key is saved in `instrument-keys.json` and subscribed to the V3 live feed.
- Crude Oil + Natural Gas uses the same live LTP, daily change, 5-minute candles and technical dashboard endpoints.
- NIFTY option-chain/OI panels and the NSE 09:15–09:30 ORB panels are hidden while Crude Oil + Natural Gas is selected because those modules are NIFTY/NSE-specific.
- MCX live data requires Upstox account/API permission for the MCX segment and an active Crude Oil + Natural Gas futures contract. If Upstox search returns no active contract, Crude Oil + Natural Gas will show unavailable rather than displaying fabricated prices.


## Mobile 5-Page Navigation Update
Mobile screen par dashboard ab 5 swipe pages mein grouped hai: Market Dashboard, ORB & Entry, OI & Price Range, Technical Analysis, aur ATM Option Chain. Bottom page dots/Back/Next controls bhi available hain. Desktop par existing full dashboard layout unchanged rakha gaya hai. Live market data aur WebSocket logic original dashboard scripts mein hi rehte hain.


## Per-Strike ATM ±2 OI Flow
Har strike par CALL OI red aur PUT OI green hai. Jis side ka OI us strike par zyada hai, us cell ke around blinking border aata hai. Server ke previous snapshot ke against OI badhne par +++++ aur ghattne par ----- ke saath numeric OI difference dikhaya jata hai. Pehle snapshot par WAIT dikh sakta hai; change tabhi calculate hota hai jab comparison snapshot available ho.
