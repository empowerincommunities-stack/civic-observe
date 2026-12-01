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

## Owner setup checklist\n\n1. In Google Cloud Console, select the existing Firebase project, enable the two APIs above, create a dedicated service account, grant the two project roles above, and create a JSON key. Keep the downloaded key private.\n2. In Cloudflare Dashboard → Workers & Pages → civic-observe → Settings → Variables and Secrets, select **Preview** and add the five bindings above. Store `FIREBASE_SERVICE_ACCOUNT_JSON` and `PLATFORM_ADMIN_BOOTSTRAP_TOKEN` as encrypted Secrets; the other three may be plain-text variables.\n3. Generate the bootstrap token locally in PowerShell (do not send it in chat):\n\n```powershell\n$bytes = New-Object byte[] 48\n[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)\n$token = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')\n$token | Set-Clipboard\n$token\n```\n\n4. Set `APP_ORIGIN` to the exact stable branch preview origin, not a commit-specific URL. Save the bindings and allow Cloudflare to rebuild the preview.\n5. Check the public, non-secret configuration report at `https://feature-p0-secure-platform-a.civic-observe.pages.dev/api/platform/health`. It reports only whether each required setting is present/valid; it never returns secret values.\n6. Sign in as the nominated, verified administrator, enter the locally generated token in the activation field, and submit. The page should refresh the Firebase ID token and route to the platform dashboard.\n\nDeploy to the branch preview first. Do not configure Production secrets or merge/deploy to production as part of this setup. Keep Firebase Firestore rules restrictive; this API uses a dedicated service identity and does not require opening browser writes.
