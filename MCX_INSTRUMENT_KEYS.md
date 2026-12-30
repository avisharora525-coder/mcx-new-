# MCX Crude Oil and Natural Gas instrument keys

`CRUDEOIL` and `NATURALGAS` are intentionally blank in `instrument-keys.json` because MCX futures instrument keys identify individual expiry contracts and change as the active contract rolls.

The server now resolves both keys automatically from Upstox Instrument Search when a valid access token is available:
- Exchange filter: `MCX`
- Search segment filter: `COMM` (Upstox returns the futures instrument segment as `MCX_FO`)
- Instrument type: `FUT`
- Selects the nearest non-expired matching contract
- Saves the resolved `MCX_FO|...` key to `instrument-keys.json` for the running contract

Do not paste an exchange token or guess an `MCX_FO|...` identifier. The app must resolve the exact current contract using the user's Upstox token.


## MCX option OI / ATM ±2
Upstox documents the Put/Call Option Chain endpoint as unavailable for MCX. The app therefore builds an MCX option-chain view using the MCX CE/PE contracts returned by the Option Contracts API and their full quotes from `/v2/market-quote/quotes`. It calculates ATM ±2 strikes, aggregate CE/PE OI and PCR from the returned quote snapshots. If the broker returns no MCX option contracts or quote permissions are missing, the app displays the API error rather than inventing OI.


## MCX option quote matching and live stream
MCX option full quotes are joined by `instrument_token` (canonical Upstox instrument key), not by the numeric exchange token alone. The ATM ±2 CE/PE contracts are also subscribed to the V3 `option_chain` stream for live premiums and OI ticks. If Upstox returns contracts but no full quotes, the API now surfaces an explicit entitlement/quote-matching error. The app can only render ticks that Upstox sends; sub-second tick arrival cannot be guaranteed by client-side polling.
