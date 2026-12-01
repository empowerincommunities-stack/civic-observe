# Cloudflare Pages platform API (zero-Blaze, no service-account key)

The `functions/api/platform` routes are Cloudflare Pages Functions. They are separate from the Firebase Cloud Functions entry point in `functions/src/index.ts`; Firebase Functions remain available for local emulator development.

The first Platform Super Admin uses a keyless owner allowlist. Cloudflare verifies the Firebase ID token signature, issuer, audience and expiry against Google's published Secure Token signing keys, then checks that the token email is verified and exactly matches the nominated owner email. Existing Firebase `platformSuperAdmin` custom claims remain supported for additional administrators later.

Firestore REST requests use the signed-in owner's Firebase ID token. Firestore Security Rules therefore remain in force; the API does not bypass rules and does not require a Google Cloud service-account JSON key, private key, IAM role grant or Blaze billing.

## Preview environment variables

Set these for **Preview** first:

- `FIREBASE_PROJECT_ID`: `civic-observer`.
- `PLATFORM_ADMIN_BOOTSTRAP_EMAIL`: exact owner email, currently `empoweringcommunities@gmail.com`.
- `APP_ORIGIN`: exact stable preview origin, e.g. `https://feature-p0-secure-platform-a.civic-observe.pages.dev`.

These are ordinary environment variables, not encrypted secrets. No Google Cloud service account, JSON key or one-time activation token is required.

## Firestore Security Rules

The rules in this branch add a narrowly scoped owner exception for the exact verified email `empoweringcommunities@gmail.com`, while preserving the existing custom-claim path. This grants the nominated owner platform-level reads without requiring an organisation membership. Ordinary users remain denied. Platform administrators still cannot write memberships or audit records directly from the browser.

The rules also permit the platform overview's read-only collection queries for organisations, user profiles and platform audit logs. The overview API sends the Firebase ID token to Firestore, so Firestore evaluates these rules. If the rules have not been published to the Firebase project, the dashboard can authenticate the owner but live metrics will return unavailable.

**Important:** updating `firestore.rules` in this Git branch does not publish them to Firebase. Do not deploy the rules until they have been reviewed and the owner explicitly approves that security-rule release.

## Endpoints

- `GET /api/platform/health`: reports whether non-secret configuration values exist.
- `GET /api/platform/access`: verifies the current Firebase ID token and returns whether it is the nominated platform administrator.
- `GET /api/platform/overview`: verifies the same authority and returns live Firestore aggregate counts and recent platform audit events.

## Owner setup checklist

1. In Cloudflare Dashboard → Workers & Pages → civic-observe → Settings → Variables and Secrets, select **Preview**.
2. Add `FIREBASE_PROJECT_ID=civic-observer`.
3. Add `PLATFORM_ADMIN_BOOTSTRAP_EMAIL=empoweringcommunities@gmail.com`.
4. Add `APP_ORIGIN=https://feature-p0-secure-platform-a.civic-observe.pages.dev`.
5. Save and allow Cloudflare to rebuild the preview.
6. Check `https://feature-p0-secure-platform-a.civic-observe.pages.dev/api/platform/health`. It must report the project ID, nominated email and app origin as configured. It never returns secrets.
7. Sign in with the nominated, email-verified Google account. The app checks `/api/platform/access` automatically and routes the owner to the Platform Control Centre when verified.

The owner email in Cloudflare must match the exact email allowlist in `firestore.rules`. If the nominated owner email changes, update both locations together and review the security-rule change. Keep Production variables and the `main` branch untouched until the owner approves release.
