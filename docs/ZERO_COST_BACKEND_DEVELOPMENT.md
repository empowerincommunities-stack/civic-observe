# Zero-cost local backend development

CIVIC OBSERVE keeps its Firebase callable backend as the authoritative server-side
security boundary. When the Firebase project cannot deploy Cloud Functions, use
the Local Emulator Suite for development and integration testing. Do not expose
the browser directly to privileged Firestore writes and do not replace callable
authorization with client-side role checks.

## Important live-project limitation

Firebase currently requires the Blaze billing plan to deploy Cloud Functions.
The Spark plan does not deploy the callable functions used by platform bootstrap,
platform administration, organisation registration, and forum operations. The
Local Emulator Suite can run and test these functions without deploying them to
the live project. This is a development/test route, not a production hosting
substitute.

## Windows PowerShell setup

1. Install a supported Node.js LTS release and Java 11 or newer.
2. From the repository root, install dependencies:

   ```powershell
   npm ci
   npm ci --prefix functions
   ```

3. Copy the environment template and populate only the Firebase **web app**
   configuration values from Firebase Console > Project settings > Your apps:

   ```powershell
   Copy-Item .env.example .env.local
   notepad .env.local
   ```

   Set `VITE_USE_FIREBASE_EMULATORS=true` in `.env.local`. Keep all
   `VITE_FIREBASE_*` values as the public web-app configuration. Never put a
   service-account JSON, private key, bootstrap credential, or other secret in
   a `VITE_*` variable.

4. Start the local Auth, Firestore, and Functions emulators:

   ```powershell
   npx firebase emulators:start --only auth,firestore,functions --project civic-observer
   ```

5. In a second PowerShell window, start the frontend:

   ```powershell
   npm run dev
   ```

6. Open the local Vite URL printed by the command. Authentication, Firestore,
   and callable function traffic will be sent to localhost emulators only when
   the development-only flag is enabled.

7. To return to the real Firebase services, set
   `VITE_USE_FIREBASE_EMULATORS=false` and restart Vite.

## Safety boundaries

- Emulator data is local test data and is not production evidence.
- Do not use the emulator to claim that a live callable function has deployed.
- Do not add Admin SDK credentials to the repository or frontend environment.
- Do not enable emulator routing in Cloudflare Pages previews or production.
- The production release still requires a supported deployment target, verified
  secrets/parameters, passing tests, and explicit owner approval.
