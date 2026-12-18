# CivicTrack Firestore Security Specification

## 1. Data Invariants
1. **Identity Integrity**: A user creating a profile (`users/{userId}`) or issue (`issues/{issueId}`) must be authenticated with a verified email (`request.auth.token.email_verified == true`), and `uid`/`citizenId` must strictly equal `request.auth.uid`.
2. **No Self-Assigned Privilege Escalation**: Regular registration can only assign `role: "citizen"`. Only a verified Admin (`isAdmin()`) may promote users to `authority` or `admin`, or write to `/admins` and `/authorities`.
3. **PII Isolation**: User email, phone number, and street address are stored exclusively in `/users/{userId}/private/info` and are readable only by the profile owner or an Admin. Public civic issues never embed personal contact PII.
4. **Immutable Fields & Temporal Integrity**: `createdAt`, `citizenId`, and `complaintNumber` cannot be altered after creation. `createdAt` and `updatedAt` must equal `request.time`.
5. **Terminal State Locking & Controlled Verification**: Once an issue reaches `Verified` (`citizenVerified == true`), non-admins cannot mutate it. Only the reporting citizen (or Admin) can transition a `Resolved` issue to `Verified` or `Reopened`.
6. **Subcollection Referential Integrity**: Subcollection writes (`history`, `comments`, `supporters`) require the parent `/issues/{issueId}` document to exist.
7. **Audit Log Immutability**: `/audit_logs` entries are append-only by authenticated users for their own `userId` and can only be read by Admins; updates and deletes are unconditionally denied.
8. **AI Recommendation Separation & Human Override Control**: Citizens may persist AI analysis artifacts only for their own submitted issues (`citizenId == request.auth.uid`) with `reviewStatus == "pending_review"`. Only verified Authority or Admin officers may review/override AI priority recommendations, mark duplicate candidates confirmed/dismissed, or write `/recurring_issue_insights`.
9. **No PII in AI Records**: AI analysis documents store only sanitized complaint summaries and IDs—never email, phone, or home address PII.

## 2. The "Dirty Dozen" + AI Hardening Payloads (All Must Yield PERMISSION_DENIED)
1. **Self-Admin Escalation**: Citizen creates `/users/{uid}` with `role: "admin"`.
2. **Shadow Field Injection on Issue Create**: Citizen creates `/issues/{id}` with extra ghost key `adminOverride: true`.
3. **Identity Spoofing on Issue Create**: Citizen A creates `/issues/{id}` with `citizenId: "citizen-B-uid"`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create an issue.
5. **PII Scraping**: Citizen A attempts `get` on `/users/citizenB/private/info`.
6. **Authority Role Bypass**: Citizen attempts to update `/issues/{id}` `status` to `"Resolved"`.
7. **Path Poisoning**: Attacker creates `/issues/../../../etc/passwd` or a 1.5KB invalid document ID.
8. **Timestamp Forgery**: Citizen creates `/issues/{id}` with backdated `createdAt` instead of `request.time`.
9. **Terminal State Tampering**: Citizen attempts to edit `title` or `status` on an issue already in `Verified` status.
10. **Supporter Vote Stuffing**: Citizen A attempts to create `/issues/{id}/supporters/citizenB` on behalf of another user.
11. **Notification Inbox Snooping**: Citizen A runs a `list` query on `/notifications` without scoping to `userId == request.auth.uid`.
12. **Audit Log Tampering**: User or Authority attempts to `update` or `delete` an entry in `/audit_logs/{logId}`.
13. **Citizen AI Review Bypass**: Citizen creates or updates `/ai_priority_recommendations/{id}` with `finalPriority: "Critical"` or `reviewStatus: "accepted"`.
14. **Recurring Insight Forgery**: Citizen attempts to read or write `/recurring_issue_insights/{id}`.
15. **Cross-Owner AI Snooping**: Citizen A runs an unscoped `list` on `/ai_analyses` without `citizenId == request.auth.uid`.

