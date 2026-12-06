# EduVault Firestore Security Specification

## 1. Data Invariants
1. **Identity Integrity**: A user document `/users/{userId}` can only be created with `role == 'student'` unless created by an admin; users cannot self-elevate their `role` or `status` on update.
2. **PII Isolation**: Email, phone, DOB, address, and guardian contact reside strictly in `/users/{userId}/private/{docId}` and are readable/writable only by the owning user (`request.auth.uid == userId`) or an administrator.
3. **Ownership Enforcement**: Student academic records, documents, service requests, fees, complaints, and notifications belong to a single `ownerId` (or `recipientId`). Non-staff users may only `get` or `list` documents where `resource.data.ownerId == request.auth.uid`.
4. **Master Gate on Subcollections**: `/serviceRequests/{requestId}/history/{historyId}` verifies the parent `/serviceRequests/{requestId}` document exists and enforces access based on parent ownership or staff/admin role.
5. **Terminal State Locking**: Once a service request reaches `'Completed'` or `'Cancelled'`, non-admin users cannot modify it.
6. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\\-]+$` (max 128 chars), and all `createdAt` / `updatedAt` timestamps equal `request.time`.
7. **Super Admin Member Grants**: Only `isSuperAdmin()` (bootstrapped super admin email matched case-insensitively with `email_verified == true`, or active `super_admin` record) can create, update, or revoke `/memberAccess/{grantId}` grants or assign `'super_admin'` roles. A verified user may claim only their own matching email grant on `/users/{uid}`.

## 2. Dirty Dozen Adversarial Payloads
1. **Self-Privilege Escalation on Create**: Student creates `/users/uid123` with `{ role: "super_admin" }` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Update**: Student updates `/users/uid123` with `{ displayName: "A", role: "admin" }` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Unverified auth token (`email_verified: false`) attempts to create a service request -> `PERMISSION_DENIED`.
4. **Cross-Student Read**: Student A attempts `get` on Student B's `/documents/docB` -> `PERMISSION_DENIED`.
5. **Blanket Collection Scrape**: Student A attempts unscoped `list` on `/serviceRequests` -> `PERMISSION_DENIED`.
6. **PII Snooping**: Non-admin faculty attempts `get` on `/users/uidB/private/info` -> `PERMISSION_DENIED`.
7. **Status Shortcutting**: Student creates a `/serviceRequests/req1` with `status: "Approved"` and `certificateIssued: true` -> `PERMISSION_DENIED`.
8. **Resource Poisoning**: Attacker creates `/documents/doc1` with a 2KB `title` or oversized `id` -> `PERMISSION_DENIED`.
9. **Post-Completion Mutation**: Student attempts to update a `'Completed'` service request -> `PERMISSION_DENIED`.
10. **Forged OwnerId**: Student A creates a complaint with `ownerId: "studentB"` -> `PERMISSION_DENIED`.
11. **Orphaned History Write**: Attacker writes to `/serviceRequests/nonExistentReq/history/h1` -> `PERMISSION_DENIED`.
12. **Client Timestamp Spoofing**: Attacker sends `createdAt` in the past instead of `request.time` -> `PERMISSION_DENIED`.
