# CIVIC OBSERVE delivery roadmap

**Delivery horizon:** January 2027  
**Release principle:** one production application, real organisation-scoped records, verified permissions, auditable actions. No demo data in operational workspaces.

## Current release position — 1 December 2026

| Workstream | Status | Evidence / exit condition |
|---|---|---|
| Firebase sign-in and protected routing | Implemented in code; live sign-in exercised | Google sign-in succeeds; route guards resolve server-issued claims and organisation membership |
| First Platform Super Admin | Implemented in code; live activation blocked pending backend configuration/deployment | Nominated verified account receives claim; profile and bootstrap audit event exist; repeated/foreign activation is denied |
| Platform dashboard | Implemented in code; access awaits first-admin activation | Shows live callable metrics only; no invented counts |
| Organisation registry and licence creation | Implemented in code; backend deployment and end-to-end verification pending | Super Admin creates organisation, licence, initial admin membership and audit event transactionally |
| Platform user directory and membership provisioning | Live directory and audited membership assignment implemented in code; CI verification pending | Super Admin-only paginated identities; verified existing accounts can be assigned a tenant role after active-licence and user-capacity checks; organisation and platform audit events written atomically |\n| Platform audit trail | Read-only live directory implemented in code; backend deployment and CI verification pending | Super Admin-only paginated platform audit events; organisation audit logs remain separate |\n| Forum registry | Initial implementation in progress | Tenant-scoped create/list callables, role and licence checks, pagination, search and audit event; CI must pass |
| Observer assignments | Not started | Coordinator assigns lead/field observers to a forum; only assigned users can access field work |
| Field observation capture | Not started | Mobile-first F1a/F1b/F2/F3 workflows with validated records, evidence references and audit history |
| Review and quality assurance | Not started | Review, return-for-correction, approval and immutable correction history |
| Reporting and exports | Not started | Traceable organisation/county/forum reports generated from verified records |
| Offline operation and sync | Not started | Encrypted/local queue strategy, conflict handling, retry and sync audit tested |
| Production security and operations | In progress | Rules/indexes reviewed, emulator tests pass, protected branch/release gates, backup and incident procedures |

## Delivery sequence and acceptance gates

### P0 — Establish platform control (immediate)

1. Complete the first nominated Platform Super Admin bootstrap.
2. Verify the custom claim, platform profile and immutable bootstrap audit record.
3. Verify platform overview, organisation registry and licence creation against the live backend.
4. Implement platform user/access management and organisation administrator onboarding. Live user and platform audit directories plus audited organisation membership provisioning are implemented in code; end-to-end verification and IPF onboarding remain outstanding.
5. Confirm the platform administrator can operate without an organisation membership.

**Exit gate:** first administrator can sign in repeatedly and reach the live Platform Control Centre; a second or non-nominated account cannot bootstrap or access platform controls.

### P1 — Onboard the Institute of Public Finance (IPF)

1. Register IPF as an organisation with an approved licence record.
2. Provision the nominated IPF organisation administrator.
3. Verify organisation-scoped access and separation from platform administration.
4. Configure IPF roles and the initial operating structure.
5. Complete a supervised end-to-end onboarding test.

**Exit gate:** IPF administrator can sign in and manage only IPF users, forums, assignments and records.

### P2 — Operational forum and field deployment

1. Complete forum registry, validation and status lifecycle.
2. Build observer assignments and assignment-based authorisation.
3. Build mobile-first attendance and observation forms (F1a, F1b, F2 and F3) from the approved methodology.
4. Capture each resident speaking turn as a separate traceable record and link official responses to the relevant contribution.
5. Support evidence metadata, review and correction history.

**Exit gate:** a real public participation exercise can be registered, staffed, observed, reviewed and closed in the application.

### P3 — Accountability, reporting and resilience

1. Build review queues and quality controls.
2. Build response tracking, unanswered contribution follow-up and accountability dashboards.
3. Generate exports and institution-ready reports from verified records.
4. Implement and test offline capture and safe synchronisation.
5. Complete accessibility, responsive/mobile, performance and security testing.

**Exit gate:** IPF can use the platform for a complete exercise and produce an auditable report.

### P4 — Production release

1. Run Firestore and Storage rules tests in emulators and independent tenant-isolation tests.
2. Verify callable authorization, schema validation, rate limits and audit coverage.
3. Verify backup/recovery, monitoring, secrets handling and incident procedures.
4. Require successful CI and code review before promotion.
5. Obtain explicit release approval before merging to `main` and allowing the production deployment.

## Architecture and release rules

- One application and one repository; no separate demo application or fabricated operational records.
- Platform Super Admin is a platform-level role and does not require an organisation membership.
- Organisation data is tenant-scoped. Backend callables enforce membership, role and licence checks; Firestore rules remain deny-by-default for browser writes.
- Privileged actions are server-authorised and auditable.
- Feature work stays on the development branch while tested. A stable Cloudflare branch-preview hostname is used for browser verification; individual commit deployment URLs are not added to Firebase authorised domains.
- Production `main` is not changed until release gates pass and the owner explicitly approves promotion.
- Work continues using emulator tests, CI and the existing zero-cash hosting/deployment options where feasible. Billing or provider limitations are investigated and documented rather than hidden or bypassed.

## Immediate next actions

1. Finish and verify the Super Admin bootstrap recovery path.
2. Establish a supported backend deployment/configuration route for the current Firebase project.
3. Verify audited organisation membership provisioning, then register IPF and assign its nominated organisation administrator. The account must already exist in Firebase Authentication and have a verified email.
4. Finish forum registry CI and tenant-isolation tests.
5. Build observer assignments, then the field observation capture workflow.
