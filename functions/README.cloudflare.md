# Cloudflare Pages platform API (zero-Blaze, no service-account key)

The `functions/api/platform` routes are Cloudflare Pages Functions. They are separate from the Firebase Cloud Functions entry point in `functions/src/index.ts`; Firebase Functions remain available for local emulator development.

The first Platform Super Admin uses a keyless owner allowlist. Cloudflare verifies the Firebase ID token signature, issuer, audience and expiry against Google's published Secure Token signing keys, then checks that the token email is verified and exactly matches the nominated owner email. Existing Firebase `platformSuperAdmin` custom claims remain supported for additional administrators later.

Firestore REST requests use the signed-in owner's Firebase ID token. Firestore Security Rules therefore remain in force; the API does not bypass rules and does not require a Google Cloud service-account JSON key, private key, IAM role grant, one-time activation token, or Blaze billing.

## Built-in Preview defaults

No Cloudflare environment variables are required for the current project. The API defaults to:

- Firebase project ID: `civic-observer`.
- Owner-nominated administrator: `empoweringcommunities@gmail.com`.

These values are public configuration, not secrets. An optional `APP_ORIGIN` variable may be set to pin requests to the stable preview origin:
`https://feature-p0-secure-platform-a.civic-observe.pages.dev`.

If the owner email changes, update the default in `functions/_shared/platform-api.ts` and the matching email in `firestore.rules` together.

## Firestore Security Rules

The rules in this branch add a narrowly scoped owner exception for the exact verified email `empoweringcommunities@gmail.com`, while preserving the existing custom-claim path. This grants the nominated owner platform-level reads without requiring an organisation membership. Ordinary users remain denied. Platform administrators still cannot write memberships or audit records directly from the browser.

The rules also permit the platform overview's read-only collection queries for organisations, user profiles and platform audit logs. The overview API sends the Firebase ID token to Firestore, so Firestore evaluates these rules. If the rules have not been published to the Firebase project, the dashboard can authenticate the owner but live metrics will return unavailable.

**Important:** updating `firestore.rules` in this Git branch does not publish them to Firebase. Do not deploy the rules until they have been reviewed and the owner explicitly approves that security-rule release.

## Endpoints

- `GET /api/platform/health`: reports non-secret configuration status.
- `GET /api/platform/access`: verifies the current Firebase ID token and returns whether it is the nominated platform administrator.
- `GET /api/platform/overview`: verifies the same authority and returns live Firestore aggregate counts and recent platform audit events.

## Verification

1. Wait for the Cloudflare Pages Preview build to finish.
2. Open `https://feature-p0-secure-platform-a.civic-observe.pages.dev/api/platform/health`; it should report built-in project and nominated-email defaults as present.
3. Sign in with the nominated, email-verified Google account. The app checks `/api/platform/access` automatically and routes the owner to the Platform Control Centre when verified.
4. The dashboard's live metrics require the updated Firestore rules to be reviewed and explicitly published. Until then, metrics remain unavailable rather than displaying sample data.

The keyless owner check is server-side and is repeated by the overview endpoint. Do not replace it with a browser-only role flag. Keep Production `main` untouched until the owner approves release.
