# Connect X to IMPULZE

Narrative Radar uses the official X API v2 with per-user OAuth 2.0 Authorization Code + PKCE. It requests only `tweet.read`, `users.read`, and `offline.access`. It does not request permission to post, like, follow, or send messages.

## X Developer Portal

1. Create or select an X Developer App and enable OAuth 2.0.
2. Set the app type to a confidential client if you have a client secret; otherwise configure it as a public client.
3. Add the exact callback URL: `https://YOUR_PRODUCTION_HOST/api/x/callback`. For local development, add `http://localhost:3000/api/x/callback` as a second callback if X permits it.
4. Enable the read scopes `tweet.read`, `users.read`, and `offline.access`.
5. Copy the OAuth 2.0 Client ID and (if issued) Client Secret.

## Environment

Set these server-only variables in local `.env.local` and the Vercel project environment for each environment:

- `X_CLIENT_ID`: X OAuth 2.0 Client ID.
- `X_CLIENT_SECRET`: optional for a public client; required for a confidential client.
- `X_REDIRECT_URI`: exact callback URL registered in the X Developer Portal.
- `X_SESSION_SECRET`: generate with `openssl rand -base64 48` (or another high-entropy secret of at least 32 characters).
- `X_TOKEN_ENCRYPTION_KEY`: generate as 32 random bytes encoded as 64 hex characters, e.g. `openssl rand -hex 32`.
- `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`: server-side Supabase project URL and service-role key. Never expose the service-role key to the browser.

Apply `supabase/migrations/20261215000100_x_user_connections.sql` to the same Supabase project configured above. The table has RLS enabled and no client policies. Only server routes use the service-role key. Do not commit real credentials.

## Flow and data handling

- Each browser gets a random, signed, HTTP-only session cookie. X credentials are associated with that session, not shared across users.
- OAuth state and PKCE verifier are short-lived, signed, and HTTP-only.
- Access and refresh tokens are encrypted using AES-256-GCM before being stored in Supabase.
- The app refreshes access tokens when needed and uses the connected user's authorization for recent public-post search.
- Disconnect attempts to revoke the X access token and deletes the stored connection.
- Narrative Radar searches recent posts (X's recent-search window), not full archive. X API access tier, billing, and rate limits still apply.

This is browser-session account linking, not a general IMPULZE login system. If the user clears browser cookies or switches browsers/devices, they must connect again.
