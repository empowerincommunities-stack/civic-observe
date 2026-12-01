# CIVIC OBSERVE Security Architecture

## Authentication
Firebase Authentication establishes user identity.

## Organisation membership
Authoritative membership records are stored at:

organizations/{orgId}/memberships/{uid}

Each membership includes:
- uid
- role
- status
- createdAt
- updatedAt

Only trusted backend operations may create or modify memberships.

## Tenant isolation
Organisation-owned records are stored beneath:

organizations/{orgId}/

Firestore Security Rules verify active membership and role permissions.

## Privileged operations
Cloud Functions using Firebase Admin SDK will perform:
- Organisation registration
- Human-readable ID generation
- Licence administration
- Membership invitations and role changes
- Forum and assignment creation
- Observation submission and review
- Evidence metadata registration
- Audit logging

Admin SDK credentials must never be included in frontend code.

## Browser write policy
Direct browser writes to institutional records are disabled in the
initial security rules. Trusted backend operations will be introduced
before enabling data capture.

## Public information
Public reports and findings must use a separate, explicitly approved
and privacy-reviewed publication process. Internal institutional
records must never become public merely because a user is authenticated.

## Important implementation note
These are initial restrictive rules. They require Firebase Emulator
testing and review before deployment. Field-observer access will later
be narrowed to assigned forums and permitted records.
