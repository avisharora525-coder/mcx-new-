# AJS NIFTY AI PRO — Optional Render Deployment

Local Windows 11 use recommended. For Render:
1. Upload project root files to a private GitHub repository.
2. Build command: `npm install`
3. Start command: `npm start`
4. Set Environment: `NODE_ENV=production`, `AJS_API_KEY` (32+ random characters), `UPSTOX_ACCESS_TOKEN`, `PAPER_TRADING_DEFAULT=true`, `REAL_TRADING_ENABLED=false`.
5. Open app → Settings → paste the same AJS_API_KEY in the deployment-key field. Upstox token must be provided only as a Render secret; the local token Settings route intentionally rejects remote requests.

Real broker order placement is disabled. This is a NIFTY market-data dashboard, not an auto-trading system.
