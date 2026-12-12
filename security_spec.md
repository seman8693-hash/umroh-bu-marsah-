# Firestore Security Specification — Album Umroh Ibu Marsah

## 1. Data Invariants
1. **Admin Authority & Bootstrapped Owner**: Only verified Google users matching the primary owner email (`seman8693@gmail.com`) with `email_verified == true` or existing in `/admins/{uid}` are administrators (`isAdmin()`). Self-promotion to `/admins/{uid}` is strictly forbidden.
2. **Public vs Draft Isolation**: Public visitors (`get` and `list`) on `/albumSettings`, `/memories`, `/stories`, `/itinerary`, and `/prayers` may ONLY read documents where `resource.data.isPublished == true`. Draft documents (`isPublished == false`) are strictly restricted to `isAdmin()`.
3. **Author Identity Integrity**: Any user-contributed document (`/prayers`, `/memories`, `/stories`, `/itinerary`) MUST enforce `incoming().authorId == request.auth.uid` on `create`, and `incoming().authorId == existing().authorId` (immutable) on `update`.
4. **Temporal Integrity**: All `createdAt` fields must equal `request.time` on creation and remain immutable on updates. All `updatedAt` fields must equal `request.time` on creation and updates.
5. **PII Isolation**: User emails are NEVER stored in public collections or `/users/{uid}`. Verified emails live strictly inside `/users/{uid}/private/info` and `/admins/{uid}`, readable only by the document owner or `isAdmin()`.
6. **Path ID & Payload Size Hardening**: All document IDs (`get`, `create`, `update`, `delete`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, max 128 chars). Every string field enforces strict `.size()` bounds and key allowlists (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Memory Create**: Sending `{ ..., isVerifiedAdmin: true }` to `/memories/m1` -> Must fail `hasOnly(...)`.
2. **Email Spoofing Admin Bypass**: Token with `email: "seman8693@gmail.com"` and `email_verified: false` updating `/albumSettings/main` -> Must fail `email_verified == true`.
3. **Client Timestamp Forgery**: Sending `createdAt: Timestamp(2020-01-01)` on `/prayers/p1` create -> Must fail `createdAt == request.time`.
4. **Author Spoofing on Prayer Create**: Signed-in user A creating `/prayers/p2` with `authorId: "user_B"` -> Must fail `authorId == request.auth.uid`.
5. **Non-Admin Draft Enumeration (`list`)**: Unauthenticated or standard user querying `/memories` without `where('isPublished', '==', true)` -> Must fail `allow list: if existing().isPublished == true || isAdmin()`.
6. **Self-Admin Privilege Escalation**: Standard user creating `/admins/{theirUid}` -> Must fail because only `isPrimaryOwner()` can write `/admins/{userId}`.
7. **ID Poisoning Attack**: Attempting `setDoc` on `/prayers/../../admins/hacker` or 500-char ID -> Must fail `isValidId()`.
8. **Oversized String DoW Attack**: Sending a 50,000-char `caption` to `/memories/m1` -> Must fail `caption.size() <= 1000`.
9. **Immutable Field Tampering**: Updating `authorId` or `createdAt` on an existing `/prayers/p1` -> Must fail immutability check and `affectedKeys().hasOnly(...)`.
10. **PII Scraping on Private Subcollection**: User B reading `/users/user_A/private/info` -> Must fail `isOwner(userId) || isAdmin()`.
11. **Non-Admin Memory Creation**: Standard signed-in user attempting to create `/memories/m99` -> Must fail `isAdmin()` requirement.
12. **Prayer Moderation Bypass**: Standard user A updating `isPublished` on `/prayers/p1` or editing User B's prayer -> Must fail ownership / `affectedKeys().hasOnly(['senderName', 'relation', 'message', 'updatedAt'])`.
