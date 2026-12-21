# Roblox Code Hunter — Phase 1 Foundation

A responsive, dark gaming-dashboard frontend for discovering Roblox redeem-code information.

## Included in this phase

- Responsive gaming dashboard UI (desktop and mobile)
- Search field and trending-game cards
- Demo search results and copy interaction
- Clear demo-data disclaimers
- Initial Supabase database schema for games, redeem codes, and source evidence

## Important status note

This is a frontend foundation, not a live code-search engine yet. The sample codes are placeholders and are **not verified working codes**. Phase 2 will connect trusted research sources and a backend search workflow.

## Deploy frontend with GitHub Pages

1. Create a GitHub repository, for example `roblox-code-hunter`.
2. Upload `index.html`, `styles.css`, `app.js`, and this README to the repository root.
3. In GitHub, open **Settings → Pages**.
4. Select **Deploy from a branch**, choose `main` and `/ (root)`, then save.
5. GitHub Pages will provide the published site URL.

## Create Supabase project

1. Create a Supabase project.
2. Open **SQL Editor**.
3. Run `supabase/schema.sql`.
4. Keep the Supabase `service_role` key private. Never expose it in browser JavaScript or commit it to GitHub.
5. In a later phase, connect the public frontend using only the project's publishable/anon key and read-only policies. Put privileged writes and AI provider keys in a server-side Edge Function.

## Planned next phase

- Connect Supabase project settings
- Build a server-side search function
- Add source ingestion and deduplication
- Add evidence-based status labels (`active`, `expired`, `unverified`)
- Add last-checked timestamps and scheduled refresh

## Verification policy

A code discovered in a post is not automatically a working code. The product should distinguish source discovery from redemption verification and show the evidence and last-checked time.
