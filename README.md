# Roblox Code Hunter — Phase 2.1 hotfix

This hotfix removes the static Phase 1 sample-results disclaimer, changes the header's initial status to CONNECTING DATABASE, and adds cache-busting version parameters to the Supabase configuration and app scripts.

## Replace in GitHub repository root
- index.html
- app.js
- supabase-config.js

Keep `styles.css` and `supabase/schema.sql`.

## Security
The frontend uses a Supabase publishable key. Never put a service_role or secret key in frontend code. Database access remains controlled by grants and RLS.

## Current functionality
The browser searches existing rows in `games` and `redeem_codes` and displays related `code_sources`. It does not yet crawl Reddit/blogs or verify codes by redeeming them.
