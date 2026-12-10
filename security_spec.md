# Hustle City Security Specification

## 1. Data Invariants
- Every document in `/saves/{userId}` belongs strictly to the authenticated user whose `request.auth.uid == userId` and `request.resource.data.uid == request.auth.uid`.
- Every document in `/leaderboard/{userId}` can only be written by the authenticated user whose `request.auth.uid == userId` and `request.resource.data.uid == request.auth.uid`, and never contains PII (`email`, `phone`, `address`).
- Numeric stats (`money`, `bestScore`, `carTier`, `apartmentTier`, `jobsCompleted`, `dayCount`) have strict type and bounded range checks (`carTier` 0..2, `apartmentTier` 0..2, non-negative scores/money).
- All writes require verified email (`request.auth.token.email_verified == true`) and server timestamp (`updatedAt == request.time`).

## 2. Adversarial Payloads Tested
1. Unauthenticated read/write to `/saves/{userId}`.
2. Cross-user read or write to `/saves/otherUid`.
3. Identity spoofing (`uid` mismatch in payload vs `request.auth.uid`).
4. Shadow field injection (`isAdmin: true` or extra undocumented keys).
5. Unverified email account attempting write (`email_verified == false`).
6. Oversized `displayName` (> 40 chars) or oversized document ID (> 128 chars).
7. Invalid upgrade tiers (`carTier: 99`, `apartmentTier: -1`).
8. Negative `money` or `bestScore` tampering.
9. Client-forged `updatedAt` timestamp != `request.time`.
10. Overwriting another user's `/leaderboard/{otherUid}` entry.
11. Injecting `email` PII field into `/leaderboard/{userId}`.
12. `uid` mutability on update (`incoming().uid != existing().uid`).
