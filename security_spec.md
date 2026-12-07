# HireLogix Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth**: `/users/{userId}` where `{userId}` strictly equals `request.auth.uid`.
- **PII Isolation**: `/users/{userId}` stores `email` and `name`. Only the verified owner (`isOwner(userId)` + `isVerified()`) can `get`, `create`, `update`, or `delete` their own document. Blanket `list` on `/users` is forbidden.
- **Subcollection Master Gate**: Every subcollection (`/users/{userId}/resumes/{resumeId}`, `/users/{userId}/applications/{appId}`, `/users/{userId}/intelReports/{reportId}`) enforces:
  1. `isVerifiedOwner(userId)` (`request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`).
  2. `isValidId()` on all document path IDs for single-document operations (`get`, `create`, `update`, `delete`).
  3. Parent existence check (`exists(/databases/$(database)/documents/users/$(userId))`) on single-document writes (`create`, `update`) so orphaned records cannot be created without a parent profile.
  4. `allow list` explicitly evaluates `resource.data.userId == request.auth.uid` without any `get()` or `exists()` calls (cost-optimized & query-enforced).
- **Terminal State Locking**: In `applications`, once `existing().status == 'Archived'`, no further updates are permitted.
- **Temporal Integrity & Immutability**: `createdAt == request.time` on `create`; `createdAt == existing().createdAt` and `updatedAt == request.time` on `update`. Identity fields (`uid`, `userId`, `id`, `jobId`) are immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: `GET /users/uid_a` with `request.auth == null`.
2. **Unverified Email Write**: `CREATE /users/uid_a` with `request.auth.token.email_verified == false`.
3. **Cross-Tenant PII Snooping**: `GET /users/uid_b` as authenticated user `uid_a`.
4. **Cross-Tenant Identity Spoofing**: `CREATE /users/uid_a/resumes/res_1` with `{ userId: "uid_b", ... }`.
5. **Shadow / Ghost Field Injection**: `CREATE /users/uid_a` with `{ ..., isAdmin: true, role: "superadmin" }`.
6. **ID Poisoning Attack**: `CREATE /users/uid_a/resumes/<200-char-invalid-id!@#>` bypassing `isValidId`.
7. **Denial-of-Wallet String Overflow**: `CREATE /users/uid_a/resumes/res_1` with `summary` > 2000 chars or `filename` > 200 chars.
8. **Unbounded Array Exhaustion**: `CREATE /users/uid_a/resumes/res_1` with `skills` array containing 65 items (limit 60) or non-string element `[123]`.
9. **Client Timestamp Forgery**: `CREATE /users/uid_a/applications/app_1` with `createdAt` set to a forged past timestamp instead of `request.time`.
10. **Immutable Field Tampering**: `UPDATE /users/uid_a/applications/app_1` attempting to mutate `jobId`, `userId`, or `createdAt`.
11. **Terminal State Mutation**: `UPDATE /users/uid_a/applications/app_1` changing `status` or `notes` when `existing().status == 'Archived'`.
12. **Blanket User Enumeration / Unprotected Collection**: `LIST /users` or `READ /arbitrary_collection/doc1`.
