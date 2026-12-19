# CivicTrack Firestore Security Specification

## 1. Data Invariants
1. **Identity Integrity**: A user creating a profile (`users/{userId}`) or issue (`issues/{issueId}`) must be authenticated with a verified email (`request.auth.token.email_verified == true`), and `uid`/`citizenId` must strictly equal `request.auth.uid`.
2. **No Self-Assigned Privilege Escalation**: Regular registration can only assign `role: "citizen"`. Only a verified Admin (`isAdmin()`) may promote users directly, approve `/authority_applications`, or write to `/admins`. Verified organization authority roles (`field_officer`, `authority_officer`, `department_head`) may only be activated via Admin grant or single-use `/officer_invitations` whose `invitedEmail` strictly matches the caller's verified email and whose `organizationId` belongs to a verified organization.
3. **Verified Organization & Multi-Tenant Isolation**: Only organizations with `verificationStatus == 'verified'` and `isActive == true` may receive auto-routed complaints or process authority actions. Authority members are strictly isolated to their own `organizationId` and `departmentId` across `/issues`, `/issue_assignments`, `/inspections`, `/internal_notes`, `/escalations`, `/appeals`, `/field_checkins`, and `/officer_invitations`.
4. **PII Isolation**: User email, phone number, and street address are stored exclusively in `/users/{userId}/private/info` and are readable only by the profile owner or an Admin. Public civic issues never embed personal contact PII.
5. **Immutable Fields & Temporal Integrity**: `createdAt`, `citizenId`, and `complaintNumber` cannot be altered after creation. `createdAt` and `updatedAt` must equal `request.time`.
6. **Terminal State Locking & Controlled Verification**: Once an issue reaches `Verified` or `Closed`, non-admins cannot mutate it. Only the reporting citizen (or Admin / authorized Department Head under head-confirmed policy) can verify/close a resolved complaint, or reopen it if unresolved. Citizens may reply only when the complaint status is `Awaiting Citizen Information`.
7. **Subcollection Referential Integrity**: Subcollection writes (`history`, `comments`, `supporters`, `followers`) require the parent `/issues/{issueId}` document to exist (or be created atomically in the same `writeBatch`).
8. **Audit Log Immutability**: `/audit_logs` entries are append-only by authenticated users for their own `userId` and can only be read by Admins; updates and deletes are unconditionally denied.
9. **AI Recommendation Separation & Human Override Control**: Citizens may persist AI analysis artifacts only for their own submitted issues (`citizenId == request.auth.uid`) with `reviewStatus == "pending_review"`. Only verified Authority or Admin officers may review/override AI priority recommendations, mark duplicate candidates confirmed/dismissed, or write `/recurring_issue_insights`.
10. **No PII in AI Records**: AI analysis documents store only sanitized complaint summaries and IDs—never email, phone, or home address PII.

## 2. The "Dirty Dozen" + Multi-Tenant Hardening Payloads (All Must Yield PERMISSION_DENIED)
1. **Self-Admin Escalation**: Citizen creates `/users/{uid}` with `role: "admin"`.
2. **Shadow Field Injection on Issue Create**: Citizen creates `/issues/{id}` with extra ghost key `adminOverride: true`.
3. **Identity Spoofing on Issue Create**: Citizen A creates `/issues/{id}` with `citizenId: "citizen-B-uid"`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create an issue.
5. **PII Scraping**: Citizen A attempts `get` on `/users/citizenB/private/info`.
6. **Authority Role Bypass**: Citizen attempts to update `/issues/{id}` `status` to `"Resolved"`.
7. **Path Poisoning**: Attacker creates `/issues/../../../etc/passwd` or a 1.5KB invalid document ID.
8. **Timestamp Forgery**: Citizen creates `/issues/{id}` with backdated `createdAt` instead of `request.time`.
9. **Terminal State Tampering**: Citizen or Authority attempts to edit `title` or `status` on an issue already in `Verified` or `Closed` status.
10. **Supporter Vote Stuffing**: Citizen A attempts to create `/issues/{id}/supporters/citizenB` on behalf of another user.
11. **Notification Inbox Snooping**: Citizen A runs a `list` query on `/notifications` without scoping to `userId == request.auth.uid`.
12. **Audit Log Tampering**: User or Authority attempts to `update` or `delete` an entry in `/audit_logs/{logId}`.
13. **Cross-Organization / Cross-Department Operational Access**: Authority Officer in Organization A reads or modifies `/issue_assignments`, `/inspections`, or `/internal_notes` belonging to Organization B or another department.
14. **Unverified Organization Routing/Approval Bypass**: Pending authority applicant attempts to self-approve `/authority_applications/{id}` or mutate `/organizations/{id}` to `verificationStatus: "verified"`.
15. **Invitation Hijacking**: Citizen A attempts to accept `/officer_invitations/{id}` addressed to `officerB@example.gov.in`, or a Department Head attempts to issue a `department_head` peer invite without Admin privileges.
