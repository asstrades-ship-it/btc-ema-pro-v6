# V6 Options Paper Trading — installation
Use the v6-options-final-integration branch, not main. Node.js 22 recommended.
Run in the checked-out repository:
```cmd
npm install --no-save --package-lock=false web-push@3.6.7
node v6-option-live-server.cjs
```
Open http://127.0.0.1:8767/ on the PC. Do not expose the local server to the public internet; it has no user authentication.
## Optional notification configuration
Set these environment variables privately in the server process environment:
- V6_OPTIONS_TELEGRAM_TOKEN
- V6_OPTIONS_TELEGRAM_CHAT_ID
- V6_OPTIONS_VAPID_PUBLIC_KEY
- V6_OPTIONS_VAPID_PRIVATE_KEY
- V6_OPTIONS_WEB_PUSH_SUBSCRIPTION
- V6_OPTIONS_STAGE8_DIR (directory containing continuously refreshed Stage 8 snapshots)
Never commit secrets or subscription JSON. Restart the server after changing its environment.
Generate a separate VAPID pair locally with npx web-push generate-vapid-keys. Host v6-options-push.html and v6-options-push-sw.js together on an HTTPS origin you control. On the phone enter the public key, enable notifications and privately transfer subscription JSON into the server environment. The private key stays on the server.
## Verification
Check GitHub Actions for the exact branch head. Test BTC, ETH and XAUT market data; saved strategies; paper valuation; averaging and partial/full exits; expiry scenarios; stale-data rejection; Telegram and phone push separately. Keep the PC server running for background paper scanning. A successful CI run is not a live delivery test.
Missing indicator data, margin or liquidation verification must not authorize trades. No real orders. No public deployment of the local API.
