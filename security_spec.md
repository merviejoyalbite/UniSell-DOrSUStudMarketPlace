# UniSell Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Every document path not explicitly matched is denied for both reads and writes.
2. **Verified Identity**: All writes require a signed-in Firebase Auth user with `request.auth.token.email_verified == true`.
3. **PII Isolation**: Email addresses are stored solely in `/users/{userId}/private/info`, readable and writable only by the owning user (`request.auth.uid == userId`) or a verified admin. `/userProfiles/{userId}` never stores emails or other PII.
4. **No Self-Assigned Privileges**: Users cannot write to `/admins/{adminId}` and cannot attach `role`, `isAdmin`, or arbitrary shadow fields to `/userProfiles/{userId}` or `/users/{userId}/private/info`.
5. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot change after creation, and `createdAt`/`updatedAt` must equal `request.time`.
6. **Strict IDs & Sizes**: All path IDs match `^[a-zA-Z0-9_\\-]+$` (max 128 chars), and every string has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read of private PII**: `GET /users/u1/private/info` with `auth: null` -> `PERMISSION_DENIED`.
2. **Cross-user PII read**: `GET /users/u1/private/info` with `auth.uid: "u2"` -> `PERMISSION_DENIED`.
3. **Unverified email spoofing admin**: `GET /users/u1/private/info` with `email: "merviejoyalbite@gmail.com"`, `email_verified: false` -> `PERMISSION_DENIED`.
4. **Shadow field on public profile create**: `CREATE /userProfiles/u1` with `{ uid: "u1", displayName: "Mika", course: "BSIT", yearLevel: "3rd Year", isDorsuVerified: true, isAdmin: true, createdAt: serverTimestamp, updatedAt: serverTimestamp }` -> `PERMISSION_DENIED`.
5. **UID spoofing on public profile create**: `CREATE /userProfiles/u2` with `auth.uid: "u1"` -> `PERMISSION_DENIED`.
6. **Email stored in public profile (PII leak)**: `CREATE /userProfiles/u1` with extra `email` field -> `PERMISSION_DENIED`.
7. **Self-promotion in admins collection**: `CREATE /admins/u1` with `{ enabled: true }` -> `PERMISSION_DENIED`.
8. **Blanket list query on private PII**: `LIST /users/u1/private` with `auth.uid: "u2"` -> `PERMISSION_DENIED`.
9. **Client-forged timestamp**: `CREATE /userProfiles/u1` with `createdAt: "2020-01-01T00:00:00Z"` -> `PERMISSION_DENIED`.
10. **Immutable field tampering**: `UPDATE /userProfiles/u1` changing `createdAt` or `uid` -> `PERMISSION_DENIED`.
11. **Value poisoning / oversized string**: `UPDATE /userProfiles/u1` with `displayName` of 5,000 chars -> `PERMISSION_DENIED`.
12. **Path ID poisoning**: `GET /userProfiles/bad$id!!` -> `PERMISSION_DENIED`.
