# CivicTrack India — Data Model Reference

## Core Firestore Collections
- `users/{uid}` & `users/{uid}/private/{info,settings,onboarding}` — Identity, role, preferences, isolated PII.
- `organizations/{orgId}`, `departments/{deptId}`, `jurisdiction_routing_rules/{ruleId}` — Verified municipal bodies, departments, and PIN/category routing rules.
- `issues/{issueId}` — Core complaints (`complaintNumber`, `citizenId`, `status`, `priority`, `categoryId`, `assignedDepartmentId`, `assignedAuthorityId`, `imageUrls`, `beforeImageUrl`, `afterImageUrl`, `latestResolutionId`, `citizenVerified`, `reopenCount`, SLA fields).
- `issue_drafts/{draftId}` — Private server-managed citizen drafts (`citizenId`-isolated).
- `issue_history/{eventId}`, `inspections/{id}`, `escalations/{id}` — Immutable timeline events, field inspections, and SLA escalations.
- `issue_resolutions/{resId}`, `issue_verifications/{verId}`, `citizen_appeals/{appealId}` — Multi-attempt field resolution reports, citizen confirm/dispute decisions, and formal appeals.
- `notifications/{id}`, `notification_preferences/{uid}`, `sla_policies/{id}`, `sla_policy_versions/{id}`, `audit_logs/{id}`, `report_exports/{jobId}`, `uploaded_media/{filename}`.

## Composite Indexes (`firestore.indexes.json`)
- `notifications`: `(userId ASC, createdAt DESC)`, `(userId ASC, isRead ASC, createdAt DESC)`
- `issues`: `(citizenId ASC, createdAt DESC)`, `(assignedDepartmentId ASC, createdAt DESC)`, `(assignedAuthorityId ASC, createdAt DESC)`
- `issue_drafts`: `(citizenId ASC, updatedAt DESC)`
- `issue_resolutions`, `issue_verifications`, `citizen_appeals`: `(issueId ASC, createdAt DESC)`
