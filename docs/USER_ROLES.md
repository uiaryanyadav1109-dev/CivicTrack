# CivicTrack India — User Roles & Permission Matrix

CivicTrack India enforces role-based access control on the backend (`server/authMiddleware.ts`, `server/middleware/accountGuard.ts`, `server/routes/authRoutes.ts`) and in Cloud Firestore (`firestore.rules`). Frontend role selection or UI state never grants privileges on its own.

| Role | Onboarding Path | Dashboard Route | Permitted Actions |
| :--- | :--- | :--- | :--- |
| **Citizen** (`citizen`) | Public self-registration (`/register`) + email verification | `/citizen/dashboard` (`/dashboard`) | Submit complaints (`/report`), view/track own complaints, comment/support/follow, confirm or dispute resolution, manage profile & settings (`/settings`), request Authority Onboarding. |
| **Authority Officer** (`authority` / `authority_officer`) | Authority application + Administrator verification | `/authority/dashboard` (`/authority`) | Review department-scoped complaints, accept/reject with documented reasons, assign field officers, record resolutions. |
| **Field Officer** (`authority` / `field_officer`) | Organization invitation acceptance | `/field-officer/dashboard` | View assigned tasks, log field check-ins & inspection notes, upload before/after repair evidence. |
| **Department Head** (`authority` / `department_head`) | Authorized administrator/authority appointment | `/department/dashboard` | Supervise department queues, officer workload, escalations, citizen appeals, and department analytics. |
| **Platform Administrator** (`admin`) | Internal secure provisioning (`admins/{uid}` / bootstrap admin) | `/admin/dashboard` (`/admin`) | Verify organizations, approve authority onboarding, manage departments/routing rules/SLAs, inspect audit logs & moderation queues. |
