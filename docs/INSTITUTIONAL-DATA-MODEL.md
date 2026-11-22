# CIVIC OBSERVE Institutional Data Model

## Platform ownership and licensing

CIVIC OBSERVE is a multi-tenant software platform.

Organisations receive permission to use the platform under an agreed
institutional licence. A licence does not transfer ownership of the
underlying software or intellectual property.

The Institute of Public Finance (IPF) is a planned first institutional
licensee. It is not hardcoded as the platform owner.

## Core records

### Organisation
An institution registered to use CIVIC OBSERVE.

Suggested readable ID: ORG-000001

### Licence
A record of the organisation's agreed platform usage rights, duration,
user limit and support arrangement.

### Observer
An organisation-specific observer profile linked to an authenticated
user account.

Suggested readable ID: OBS-IPF-000124

### Forum
A public participation event registered by an authorised organisation.

Suggested readable ID: FOR-IPF-2026-000087

### Assignment
A specific observer's responsibility for a particular forum.

Suggested readable ID: ASN-IPF-2026-000032

## Identifier rules

- Internal database document IDs are distinct from readable identifiers.
- Readable identifiers are assigned by trusted backend services.
- Identifiers are immutable and never reused.
- Organisation codes are unique and reserved centrally.
- A user's login account is distinct from their observer profile.
- Observer profiles are scoped to an organisation.
- Forum records belong to exactly one organisation.
- Assignments must reference an observer and a forum belonging to
  the same organisation.

## Tenant isolation

All organisation-owned records must carry an organisation ID.
Firestore Security Rules and trusted server-side functions must enforce
organisation membership and role permissions.

Client-side filtering is not a security boundary.

## Forum geography

Forum location records must use stable geography identifiers and retain
the recorded location names for historical reporting.

The production national geography dataset must be validated against
authoritative sources before it is enabled.

## Important implementation boundary

These schemas validate application input. They do not themselves
authenticate users, generate trusted IDs, enforce licences or provide
Firestore security. Those protections must be implemented and tested
on the backend before production data is accepted.
