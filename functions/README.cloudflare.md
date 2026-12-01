# Cloudflare Pages platform API (zero-Blaze deployment)

The `functions/api/platform` routes are Cloudflare Pages Functions. They are separate from the Firebase Cloud Functions entry point in `functions/src/index.ts`; Firebase Functions remain available for local emulator development.

## Required Cloudflare Pages environment configuration

Set the following for the Preview environment first. Use encrypted Secrets for the service account JSON and bootstrap token.

- `FIREBASE_PROJECT_ID`: Firebase project ID.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: complete JSON key for a dedicated Google service account.
- `PLATFORM_ADMIN_BOOTSTRAP_EMAIL`: owner-nominated, verified administrator email.
- `PLATFORM_ADMIN_BOOTSTRAP_TOKEN`: a randomly generated one-time secret of at least 32 characters.
- `APP_ORIGIN`: exact Pages preview origin, e.g. `https://feature-p0-secure-platform-a.civic-observe.pages.dev`.

The service account must have only the permissions needed to update Firebase Authentication users and read/write the Firestore platform bootstrap, user profile and platform audit records. Do not use a personal Google account key. Do not put secrets in Vite variables, source files, GitHub commits, browser storage, or chat.

Enable the Identity Toolkit API and Cloud Firestore API for the Firebase project. The service account needs permission to mint OAuth access tokens and administer Firebase Authentication custom attributes, plus Firestore document read/write access. Review the exact IAM role grants before enabling the endpoint.

The bootstrap endpoint verifies Firebase ID-token signatures against Google's published signing keys, checks issuer/audience/expiry and the verified nominated email, compares the one-time secret, reserves a single-UID Firestore lock, then issues the custom claim and writes the profile and audit record. A completed lock cannot be claimed by another account. The dashboard endpoint independently verifies the Firebase token and server-issued platform claim before returning live aggregate metrics.

Deploy to the branch preview first. Do not configure Production secrets or merge/deploy to production as part of this setup. Keep Firebase Firestore rules restrictive; this API uses a dedicated service identity and does not require opening browser writes.
