# Isolated V6 Options deployment

Use only the v6-options-final-integration branch. Do not deploy over existing V6 or V7 workers.

1. Create a separate D1 database named sri-matsya-v6-options-db.
2. Apply options-cloud/schema.sql to that database.
3. Copy wrangler.example.jsonc to wrangler.jsonc locally or in a private CI environment; replace the database ID with the new D1 ID. Enable workers_dev only when ready for HTTPS access.
4. Set OPTIONS_ACCESS_TOKEN as a Worker secret (random, at least 32 characters). Never commit it. Keep scanner, Telegram and push disabled for initial deployment.
5. Deploy options-cloud using Wrangler with its own configuration and static assets. Check unauthenticated /api/paper is denied, authenticated /health works, and /options/ loads.
6. Test paper-only lifecycle and market freshness with the mobile browser. Enable scanner only after validation. Configure Telegram and VAPID secrets separately and verify delivery before relying on alerts.

No exchange order credentials are needed. Real orders remain disabled. Cloudflare account authorization and database creation are required. Free-tier quotas and live data availability are not guaranteed. This guide is not evidence of deployment.
