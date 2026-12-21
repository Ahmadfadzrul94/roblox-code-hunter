# Roblox Code Hunter — Phase 2

This version connects the GitHub Pages frontend to Supabase with a browser-safe publishable key.

## Upload/replace in the repository root
- index.html
- app.js
- supabase-config.js

Keep styles.css unchanged. Keep `supabase/schema.sql` in the repository.

## Security
The configured key is a Supabase publishable key intended for browser use. Never put a service_role or secret API key in frontend code or GitHub. RLS policies and database grants control access.

If browser requests return 401/403, run `supabase/permissions.sql` in Supabase SQL Editor. It grants SELECT only; RLS remains active.

## Current capability
Search reads existing game and code rows from Supabase. It does not yet crawl blogs/Reddit or independently redeem/test codes. Keep codes unverified until there is reliable redemption evidence.
