export type UserRole = 'citizen' | 'authority' | 'admin';

export type AuthorityLevel =
  | 'field_officer'
  | 'authority_officer'
  | 'department_head'
  | 'officer';

export type OrganizationVerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export type IssuePriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type IssueStatus =
  | 'Submitted'
  | 'Awaiting Authority Routing'
  | 'Under Review'
  | 'Accepted'
  | 'Assigned'
  | 'In Progress'
  | 'Awaiting Citizen Information'
  | 'Unable to Resolve'
  | 'Duplicate'
  | 'Rejected'
  | 'Resolved'
  | 'Awaiting Citizen Confirmation'
  | 'Verified'
  | 'Closed'
  | 'Reopened';

export type IssueRoutingStatus =
  | 'auto_routed'
  | 'manually_routed'
  | 'unmatched_awaiting_routing'
  | 'reassigned_department';

export type AiAnalysisStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'skipped';

export interface UserProfile {
  uid: string;
  fullName: string;
  role: UserRole;
  organizationId?: string;
  organizationName?: string;
  departmentId?: string;
  authorityLevel?: AuthorityLevel;
  acceptedTermsAt?: string;
  isActive: boolean;
  profileImage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  shortCode: string;
  organizationType:
    | 'Municipal Corporation'
    | 'Municipal Council'
    | 'Nagar Panchayat'
    | 'Urban Local Body'
    | 'State Utility Board'
    | 'Public Works Authority'
    | 'Sanitation Authority';
  officialEmail: string;
  contactPhone?: string;
  stateUt: string;
  district?: string;
  cityTown: string;
  address?: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  isActive: boolean;
  headAdminUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthorityApplication {
  id: string;
  applicantUid: string;
  applicantName: string;
  applicantEmail: string;
  organizationName: string;
  shortCode: string;
  organizationType: Organization['organizationType'];
  officialEmail: string;
  contactPhone?: string;
  stateUt: string;
  district?: string;
  cityTown: string;
  wardCoverage?: string;
  pinCodes?: string[];
  requestedCategoryIds: string[];
  initialDepartmentName: string;
  designationTitle: string;
  justificationNote: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewerName?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  createdOrganizationId?: string;
  createdDepartmentId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Jurisdiction {
  id: string;
  organizationId: string;
  departmentId?: string;
  name: string;
  stateUt: string;
  district?: string;
  cityTown: string;
  wardNames?: string[];
  pinCodes?: string[];
  boundaryPolygon?: Array<{ lat: number; lng: number }>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoutingRule {
  id: string;
  organizationId: string;
  organizationName?: string;
  departmentId: string;
  departmentName?: string;
  jurisdictionId?: string;
  name: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  wardKeywords?: string[];
  pinCodes?: string[];
  categoryIds: string[];
  priorityWeight: number;
  isActive: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OfficerInvitation {
  id: string;
  inviteCode: string;
  organizationId: string;
  organizationName: string;
  departmentId: string;
  departmentName: string;
  invitedEmail: string;
  invitedName: string;
  targetAuthorityLevel: Exclude<AuthorityLevel, 'officer'>;
  designationTitle: string;
  supervisorUid?: string;
  invitedByUid: string;
  invitedByName: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expiresAt: string;
  acceptedByUid?: string;
  acceptedAt?: string;
  createdAt: string;
}

export interface AuthorityMember {
  uid: string;
  organizationId?: string;
  organizationName?: string;
  departmentId: string;
  title: string;
  officerName?: string;
  authorityLevel: AuthorityLevel;
  supervisorUid?: string;
  permissions: string[];
  isActive: boolean;
  invitationId?: string;
  grantedBy?: string;
  assignedAt: string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  pinCode?: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  organizationId?: string;
  organizationName?: string;
  departmentName: string;
  description: string;
  contactEmail: string;
  municipalityType?:
    | 'Municipal Corporation'
    | 'Municipal Council'
    | 'Nagar Panchayat'
    | 'Urban Local Body';
  stateUt?: string;
  cityTown?: string;
  wardCoverage?: string;
  isActive?: boolean;
  headOfficerId?: string;
  headOfficerName?: string;
  authorizedCategoryIds?: string[];
  createdAt: string;
}

export interface IssueCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  subcategories?: string[];
  defaultDepartmentId?: string;
  isActive: boolean;
}

export interface CivicIssue {
  id: string;
  complaintNumber: string;
  title: string;
  description: string;
  categoryId: string;
  categoryName: string;
  subcategory?: string;
  citizenId: string;
  citizenName: string;
  latitude: number;
  longitude: number;
  locationAddress: string;
  areaWard: string;
  country?: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  municipalityType?:
    | 'Municipal Corporation'
    | 'Municipal Council'
    | 'Nagar Panchayat'
    | 'Urban Local Body';
  pinCode?: string;
  landmark?: string;
  houseNumber?: string;
  priority: IssuePriority;
  status: IssueStatus;
  assignedOrganizationId?: string;
  assignedOrganizationName?: string;
  assignedDepartmentId?: string;
  assignedDepartmentName?: string;
  assignedAuthorityId?: string;
  assignedOfficerName?: string;
  routingStatus?: IssueRoutingStatus;
  routingReason?: string;
  matchedRuleId?: string;
  acknowledgedByOfficerAt?: string;
  inspectionDeadline?: string;
  reopenCount?: number;
  escalated?: boolean;
  escalationLevel?: 1 | 2 | 3;
  officialRemarks?: string;
  rejectionReason?: string;
  unableToResolveReason?: string;
  duplicateOfIssueId?: string;
  infoRequestPrompt?: string;
  citizenResponseText?: string;
  closurePolicyApplied?: ClosurePolicy;
  idempotencyKey?: string;
  slaSnapshot?: SlaPolicySnapshot;
  slaDeadlineAt?: string;
  slaAckDeadlineAt?: string;
  slaAssignDeadlineAt?: string;
  acknowledgedAt?: string;
  assignedAt?: string;
  workStartedAt?: string;
  slaPaused?: boolean;
  slaPauseType?: SlaPauseType;
  slaPauseReason?: string;
  slaPausedAt?: string;
  slaPausedBy?: string;
  slaTotalPausedMs?: number;
  slaLastEvaluatedAt?: string;
  whenStarted?: string;
  isOngoing?: boolean;
  supportCount: number;
  followerCount?: number;
  imageUrls: string[];
  photoEvidence?: Array<{
    url: string;
    caption?: string;
    origin: 'camera_gps' | 'exif_photo' | 'device_gps' | 'map_pin' | 'manual_address';
    capturedAt: string;
    exifLatitude?: number;
    exifLongitude?: number;
  }>;
  locationSource?: 'camera_gps' | 'exif_photo' | 'device_gps' | 'map_pin' | 'manual_address';
  beforeImageUrl?: string;
  afterImageUrl?: string;
  resolutionDescription?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  citizenVerified: boolean;
  verificationDate?: string;
  resolutionRating?: number;
  resolutionFeedback?: string;
  fieldCheckInAt?: string;
  aiExplainabilitySummary?: string;
  aiAnalysisStatus?: AiAnalysisStatus;
  aiRecommendedCategory?: string;
  aiRecommendedPriority?: IssuePriority;
  aiConfidence?: number;
  aiSummary?: string;
  isDemoSeed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IssueStatusHistoryEntry {
  id: string;
  issueId: string;
  previousStatus: string;
  newStatus: IssueStatus;
  changedBy: string;
  changedByName: string;
  changedByRole: UserRole;
  remarks: string;
  createdAt: string;
}

export interface IssueComment {
  id: string;
  issueId: string;
  userId: string;
  authorName: string;
  authorRole: UserRole;
  commentType?: 'public_comment' | 'info_request' | 'authority_update';
  comment: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  notificationType:
    | 'issue_submitted'
    | 'status_update'
    | 'assignment'
    | 'comment'
    | 'inspection'
    | 'escalation'
    | 'resolution'
    | 'verification'
    | 'ai_duplicate'
    | 'department_alert'
    | 'system';
  category?: 'issues' | 'assignments' | 'updates' | 'escalations' | 'system' | 'security';
  priority?: IssuePriority;
  issueId?: string;
  complaintNumber?: string;
  departmentId?: string;
  destinationRoute?: string;
  isRead: boolean;
  readAt?: string;
  deliveryStatus?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  userId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: string;
  createdAt: string;
}

export interface IssueAssignmentRecord {
  id: string;
  issueId: string;
  organizationId?: string;
  departmentId: string;
  departmentName: string;
  assignedOfficerId: string;
  assignedOfficerName: string;
  assignedByUid: string;
  assignedByName: string;
  inspectionDeadline?: string;
  assignmentNote?: string;
  status: 'active' | 'acknowledged' | 'reassigned' | 'unable_to_resolve' | 'completed';
  acknowledgedAt?: string;
  unableToResolveReason?: string;
  assignedAt: string;
}

export interface InspectionRecord {
  id: string;
  issueId: string;
  departmentId: string;
  officerId: string;
  officerName: string;
  scheduledAt: string;
  completedAt?: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  findings?: string;
  locationObservations?: string;
  recommendedNextAction?: string;
  evidenceUrls: string[];
  createdAt: string;
  updatedAt: string;
}

export interface InternalNoteRecord {
  id: string;
  issueId: string;
  departmentId: string;
  authorUid: string;
  authorName: string;
  authorRole: 'authority' | 'admin';
  note: string;
  noteType: 'assignment' | 'inspection' | 'escalation' | 'general';
  createdAt: string;
}

export type EscalationTriggerType =
  | 'sla_overdue'
  | 'critical_unreviewed'
  | 'repeated_reopen'
  | 'prolonged_inactivity'
  | 'manual';

export interface EscalationRecord {
  id: string;
  issueId: string;
  complaintNumber: string;
  departmentId: string;
  level: 1 | 2 | 3;
  reason: string;
  triggerType: EscalationTriggerType;
  triggeredByUid: string;
  triggeredByName: string;
  status: 'open' | 'acknowledged' | 'resolved';
  acknowledgedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export type WorkingHoursPolicy = '24x7_calendar' | 'working_hours_ist';
export type ClosurePolicy = 'citizen_or_head' | 'auto_after_grace' | 'authority_head_confirmed';
export type SlaPauseType =
  | 'awaiting_citizen_info'
  | 'external_dependency'
  | 'temporary_suspension'
  | 'operational_exception';
export type SlaComputedStatus = 'on_track' | 'approaching' | 'breached' | 'paused' | 'completed';

export interface SlaPolicy {
  id: string;
  name: string;
  categoryId?: string;
  priority?: IssuePriority;
  departmentId?: string;
  stateUt?: string;
  acknowledgementDeadlineHours: number;
  assignmentDeadlineHours: number;
  resolutionDeadlineHours: number;
  level1ThresholdPercent: number;
  level2BreachMinutes: number;
  level3AfterBreachHours: number;
  workingHoursPolicy: WorkingHoursPolicy;
  workingStartHourIst: number;
  workingEndHourIst: number;
  holidays: string[];
  pauseStopsClock: boolean;
  enabled: boolean;
  version: number;
  updatedBy: string;
  updatedAt: string;
  createdAt: string;
}

export interface SlaPolicyVersion {
  id: string;
  policyId: string;
  version: number;
  snapshot: Omit<SlaPolicy, 'createdAt' | 'updatedAt'>;
  changedBy: string;
  changedByName: string;
  changeSummary: string;
  createdAt: string;
}

export interface SlaPolicySnapshot {
  policyId: string;
  policyName: string;
  version: number;
  acknowledgementDeadlineHours: number;
  assignmentDeadlineHours: number;
  resolutionDeadlineHours: number;
  level1ThresholdPercent: number;
  level2BreachMinutes: number;
  level3AfterBreachHours: number;
  workingHoursPolicy: WorkingHoursPolicy;
  workingStartHourIst: number;
  workingEndHourIst: number;
  holidays: string[];
  pauseStopsClock: boolean;
  capturedAt: string;
}

export interface SlaLifecycleEvaluation {
  issueId: string;
  submittedAt: string;
  acknowledgedAt?: string;
  assignedAt?: string;
  workStartedAt?: string;
  resolvedAt?: string;
  verifiedAt?: string;
  closedAt?: string;
  ackDeadlineAt: string;
  assignDeadlineAt: string;
  resolutionDeadlineAt: string;
  elapsedMs: number;
  remainingMs: number;
  targetMs: number;
  percentConsumed: number;
  breachStatus: SlaComputedStatus;
  ackBreached: boolean;
  escalationLevel: 0 | 1 | 2 | 3;
  isPaused: boolean;
  pauseType?: SlaPauseType;
  pauseReason?: string;
  pausedAt?: string;
  totalPausedMs: number;
}

export interface CategorySlaOverride {
  categoryId: string;
  criticalSlaHours: number;
  highSlaHours: number;
  mediumSlaHours: number;
  lowSlaHours: number;
}

export interface PlatformSettings {
  id: 'global';
  criticalSlaHours: number;
  highSlaHours: number;
  mediumSlaHours: number;
  lowSlaHours: number;
  inactivityEscalationHours: number;
  repeatedReopenThreshold: number;
  autoEscalateCriticalAfterHours: number;
  workingHoursPolicy?: WorkingHoursPolicy;
  closurePolicy?: ClosurePolicy;
  citizenConfirmationWindowHours?: number;
  categorySlaOverrides?: CategorySlaOverride[];
  notifyOnAssignment: boolean;
  notifyOnEscalation: boolean;
  notifyOnResolution: boolean;
  notifyOnReopen: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface IssueFollowRecord {
  issueId: string;
  userId: string;
  createdAt: string;
}

export interface AbuseReportRecord {
  id: string;
  targetType: 'issue' | 'comment';
  targetId: string;
  issueId: string;
  complaintNumber?: string;
  reporterUid: string;
  reporterName: string;
  reason: 'spam_or_fake' | 'abusive_language' | 'privacy_pii_exposure' | 'duplicate_abuse' | 'other';
  details: string;
  status: 'open' | 'reviewed_valid' | 'dismissed';
  reviewedBy?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppealRecord {
  id: string;
  issueId: string;
  complaintNumber: string;
  departmentId?: string;
  citizenId: string;
  citizenName: string;
  reason: string;
  evidenceUrls: string[];
  status: 'submitted' | 'under_review' | 'upheld_reopened' | 'rejected';
  reviewedBy?: string;
  reviewerName?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FieldCheckInRecord {
  id: string;
  issueId: string;
  departmentId: string;
  officerUid: string;
  officerName: string;
  checkInNote?: string;
  latitude?: number;
  longitude?: number;
  createdAt: string;
}

export interface AiCategorySuggestion {
  suggestedCategoryId: string;
  suggestedCategoryName: string;
  confidencePercent: number;
  confidence: number;
  requiresManualReview: boolean;
  rationale: string;
  modelName?: string;
  advisoryNotice: string;
}

export interface AiDuplicateCandidateResult {
  id: string;
  complaintNumber: string;
  title: string;
  similarityScore: number;
  geographicDistanceMeters?: number;
  similarityReason: string;
}

export interface AiTriageAnalysis {
  suggestedCategoryId: string;
  suggestedCategoryName: string;
  categoryConfidence: number;
  requiresManualReview: boolean;
  recommendedPriority: IssuePriority;
  priorityConfidence: number;
  severityRationale: string;
  summaryAnalysis: string;
  recommendedDepartment: string;
  suggestedActions: string[];
  potentialDuplicates: AiDuplicateCandidateResult[];
  modelName?: string;
  explainabilityNotice: string;
}

export interface AiPriorityRecommendation {
  recommendedPriority: IssuePriority;
  confidence: number;
  explanation: string;
  recommendedAction: string;
  requiresHumanReview: boolean;
  modelName?: string;
  advisoryNotice: string;
}

export interface AiIssueSummary {
  conciseSummary: string;
  keyFacts: string[];
  verificationStatusNote: string;
  modelName?: string;
  advisoryNotice: string;
}

export interface AiInsightsReport {
  executiveSummary: string;
  recurringPatterns: Array<{
    patternTitle: string;
    affectedArea: string;
    category: string;
    supportingComplaintNumbers: string[];
    confidence: number;
    evidenceNote: string;
  }>;
  actionableRecommendations: Array<{
    actionTitle: string;
    targetDepartment: string;
    rationale: string;
  }>;
  modelName?: string;
  explainabilityNotice: string;
}

export interface AuthorityAssistantResponse {
  answer: string;
  referencedComplaints: Array<{
    complaintNumber: string;
    title: string;
    status: string;
    areaWard: string;
  }>;
  insufficientData: boolean;
  modelName?: string;
  dataSource?: 'firestore' | 'demonstration';
  scope?: string;
  advisoryNotice: string;
}

// --- Firestore Persisted AI Records ---

export interface AiAnalysisRecord {
  id: string;
  issueId: string;
  citizenId: string;
  analysisType: 'classification' | 'triage' | 'summary';
  modelName: string;
  inputReference: string;
  resultSummary: string;
  recommendedCategory?: string;
  confidence: number;
  reviewStatus: 'pending_review' | 'accepted' | 'overridden';
  reviewedBy?: string;
  overrideReason?: string;
  createdAt: string;
}

export interface DuplicateCandidateRecord {
  id: string;
  sourceIssueId: string;
  citizenId: string;
  candidateIssueId: string;
  candidateComplaintNumber: string;
  similarityScore: number;
  geographicDistanceMeters: number;
  explanation: string;
  reviewStatus: 'pending_review' | 'confirmed_duplicate' | 'dismissed';
  reviewedBy?: string;
  createdAt: string;
}

export interface AiPriorityRecommendationRecord {
  id: string;
  issueId: string;
  citizenId: string;
  recommendedPriority: IssuePriority;
  explanation: string;
  recommendedAction?: string;
  confidence: number;
  requiresHumanReview: boolean;
  reviewedBy?: string;
  finalPriority?: IssuePriority;
  overrideReason?: string;
  createdAt: string;
}

export interface RecurringIssueInsightRecord {
  id: string;
  areaReference: string;
  category: string;
  observation: string;
  supportingIssueIds: string[];
  confidence: number;
  dataPeriod: string;
  reviewStatus: 'pending_review' | 'acknowledged' | 'action_scheduled' | 'dismissed';
  reviewedBy?: string;
  generatedAt: string;
}

// --- Geospatial Map API Types ---

export interface GeocodeSuggestion {
  displayName: string;
  shortLabel: string;
  areaWard: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  pinCode?: string;
  latitude: number;
  longitude: number;
}

export interface ReverseGeocodeResult {
  locationAddress: string;
  areaWard: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  pinCode?: string;
  latitude: number;
  longitude: number;
}

export interface AreaSummaryStat {
  areaWard: string;
  stateUt?: string;
  cityTown?: string;
  total: number;
  resolved: number;
  pending: number;
  criticalOrHigh: number;
  overdue: number;
  resolutionRatePercent: number;
  topCategory: string;
  centerLatitude: number;
  centerLongitude: number;
}

// --- Phase 10: Analytics, Transparency & Civic Intelligence Types ---

export type AnalyticsDatePreset = '7d' | '30d' | '90d' | '365d' | 'all' | 'custom';
export type TrendGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface AnalyticsFilterState {
  datePreset: AnalyticsDatePreset;
  fromDate: string;
  toDate: string;
  departmentId: string;
  categoryId: string;
  status: string;
  priority: string;
  areaWard: string;
  stateUt?: string;
  officerId: string;
  granularity: TrendGranularity;
}

export interface AnalyticsKpiSummary {
  totalComplaints: number;
  openComplaints: number;
  resolvedComplaints: number;
  pendingComplaints: number;
  inProgressComplaints: number;
  verifiedComplaints: number;
  reopenedComplaints: number;
  overdueComplaints: number;
  criticalComplaints: number;
  avgResolutionHours: number;
  resolutionSuccessRatePercent: number;
  citizenSatisfactionRatePercent: number | null;
  periodReceived: number;
  periodResolved: number;
  periodReceivedDeltaPercent: number | null;
  periodResolvedDeltaPercent: number | null;
  periodLabel: string;
}

export interface TrendBucketPoint {
  key: string;
  label: string;
  reported: number;
  resolved: number;
  reopened: number;
  pendingAtSnapshot: number;
}

export interface CategoryAnalyticsRow {
  categoryId: string;
  categoryName: string;
  total: number;
  resolved: number;
  pending: number;
  overdue: number;
  avgResolutionHours: number;
  resolutionRatePercent: number;
}

export interface PriorityAnalyticsRow {
  priority: IssuePriority;
  count: number;
  resolvedCount: number;
  overdueCount: number;
}

export interface DepartmentPerformanceRow {
  departmentId: string;
  departmentName: string;
  totalAssigned: number;
  resolvedCount: number;
  pendingCount: number;
  overdueCount: number;
  avgResolutionHours: number;
  resolutionRatePercent: number;
  severityWeightedLoad: number;
  workloadSharePercent: number;
  activeOfficers: number;
  contextNote: string;
}

export interface OfficerPerformanceRow {
  officerId: string;
  officerName: string;
  departmentId: string;
  departmentName: string;
  authorityLevel: AuthorityLevel;
  assignedCount: number;
  completedCount: number;
  pendingCount: number;
  overdueCount: number;
  avgHandlingHours: number;
  workloadPercent: number;
  recentActivityAt: string | null;
}

export interface RecurringHotspotTrend {
  id: string;
  areaWard: string;
  categoryId: string;
  categoryName: string;
  incidentCount: number;
  unresolvedCount: number;
  reopenTotal: number;
  growthPercent: number | null;
  centerLatitude: number;
  centerLongitude: number;
  radiusMeters: number;
  supportingComplaintNumbers: string[];
  observation: string;
  distinctionNote: string;
}

export interface PublicResolvedSample {
  id: string;
  complaintNumber: string;
  title: string;
  categoryName: string;
  areaWard: string;
  status: IssueStatus;
  priority: IssuePriority;
  resolvedAt?: string;
  resolutionHours?: number;
  citizenVerified: boolean;
}

export interface AnalyticsMethodologyNote {
  periodWindow: string;
  comparisonWindow: string;
  calculationNotes: string[];
  limitations: string[];
}

export interface PublicTransparencyPayload {
  source: 'firestore' | 'demonstration';
  generatedAt: string;
  cached: boolean;
  filtersApplied: AnalyticsFilterState;
  filterOptions: {
    categories: Array<{ id: string; name: string }>;
    departments: Array<{ id: string; name: string }>;
    areas: string[];
    states?: string[];
  };
  kpis: AnalyticsKpiSummary;
  trends: TrendBucketPoint[];
  byCategory: CategoryAnalyticsRow[];
  byStatus: Array<{ status: IssueStatus; count: number }>;
  byPriority: PriorityAnalyticsRow[];
  departmentAggregates: Array<{
    departmentId: string;
    departmentName: string;
    totalAssigned: number;
    resolvedCount: number;
    pendingCount: number;
    avgResolutionHours: number;
    resolutionRatePercent: number;
    severityWeightedLoad: number;
    contextNote: string;
  }>;
  areaStats: AreaSummaryStat[];
  recurringHotspots: RecurringHotspotTrend[];
  recentlyResolved: PublicResolvedSample[];
  methodology: AnalyticsMethodologyNote;
}

export interface AdminAnalyticsPayload extends PublicTransparencyPayload {
  departmentPerformance: DepartmentPerformanceRow[];
  officerPerformance: OfficerPerformanceRow[];
  officerScopeNotice: string;
}

export interface CivicAiInsightsSummary {
  periodAnalyzed: string;
  insufficientData: boolean;
  executiveSummary: string;
  observations: string[];
  recommendations: string[];
  dataLimitationsNote: string;
  humanReviewNotice: string;
  modelName?: string;
}

export interface AiWritingAssistResponse {
  suggestedTitle: string;
  improvedDescription: string;
  translatedText?: string;
  targetLanguage: 'en' | 'hi';
  suggestedCategoryId: string;
  suggestedCategoryName: string;
  recommendedPriority: IssuePriority;
  missingDetailsChecklist: string[];
  clarifyingSummary: string;
  modelName?: string;
  advisoryNotice: string;
}

export interface CivicHelpAssistantResponse {
  answer: string;
  steps: string[];
  relatedRoutes: Array<{ label: string; path: string }>;
  emergencyDisclaimer: string;
  modelName?: string;
  groundingNotice: string;
}

export interface NotificationPreferences {
  uid: string;
  issueStatusUpdates: boolean;
  assignmentUpdates: boolean;
  commentsAndReplies: boolean;
  resolutionUpdates: boolean;
  departmentAnnouncements: boolean;
  systemNotifications: boolean;
  emailNotifications: boolean;
  securityAlerts?: boolean;
  communityActivity?: boolean;
  slaWarnings?: boolean;
  escalationAlerts?: boolean;
  quietHoursEnabled?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  digestFrequency?: 'instant' | 'daily' | 'weekly';
  updatedAt?: string;
}

export type InterfaceDensity = 'comfortable' | 'compact';
export type DateFormatPreference = 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY';
export type TimeFormatPreference = '12h' | '24h';
export type ProfileVisibilityLevel = 'public_minimal' | 'authority_only' | 'private';
export type PublicLocationPrecision = 'ward_area' | 'city_only';
export type DistanceUnit = 'km' | 'm';

export interface UserSettings {
  uid: string;
  // Profile & visibility
  displayName?: string;
  bio?: string;
  locality?: string;
  dateOfBirth?: string;
  profileVisibility: ProfileVisibilityLevel;
  showDisplayName: boolean;
  showLocality: boolean;
  // Appearance
  themePreference: 'light' | 'dark' | 'system';
  colorTheme: 'aurora' | 'emerald' | 'sunset' | 'midnight' | 'paper' | 'tricolour';
  interfaceDensity: InterfaceDensity;
  textScale: '100' | '112' | '125';
  highContrast: boolean;
  reducedMotion: boolean;
  // Language & Accessibility
  language: 'en' | 'hi' | 'bn';
  dateFormat: DateFormatPreference;
  timeFormat: TimeFormatPreference;
  timezone: string;
  simpleLanguage: boolean;
  voiceInputEnabled: boolean;
  readAloudEnabled: boolean;
  // Location & Maps
  defaultMapStyle: 'street' | 'light' | 'dark' | 'terrain' | 'satellite' | 'hybrid';
  defaultMapZoom: number;
  locationSharingEnabled: boolean;
  defaultSearchArea: string;
  distanceUnit: DistanceUnit;
  publicLocationPrecision: PublicLocationPrecision;
  // Privacy & Workspace Preferences
  complaintVisibilityDefault: 'public_anonymized' | 'ward_aggregated';
  notificationPrivacy: 'full_preview' | 'hide_sensitive';
  defaultDashboardView: 'overview' | 'map' | 'reports';
  autoSaveDrafts: boolean;
  // Role-specific preferences
  showNearbyAlerts: boolean;
  defaultQueueSort: 'priority' | 'newest' | 'sla_due';
  showUnassignedFirst: boolean;
  autoOpenNavigation: boolean;
  preferLowDataUploads: boolean;
  requireReasonForOverrides: boolean;
  // Account deletion request metadata
  deletionRequestedAt?: string;
  deletionReason?: string;
  updatedAt?: string;
}

export interface ConnectedServiceStatus {
  id: string;
  name: string;
  category: 'authentication' | 'database' | 'ai' | 'maps' | 'email' | 'storage';
  status: 'connected' | 'not_configured' | 'fallback';
  purpose: string;
  detail: string;
  canDisconnect: boolean;
}

export interface UserSessionSummary {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  signInProvider: string;
  authTime: string | null;
  tokenIssuedAt: string | null;
  tokenExpiresAt: string | null;
  userAgent: string;
}

export interface DepartmentRecommendationResponse {
  recommendedDepartmentId: string;
  recommendedDepartmentName: string;
  confidence: number;
  rationale: string;
  advisoryNotice: string;
  modelName?: string;
}

export interface FieldOfficerTasksResponse {
  source: 'firestore' | 'demonstration';
  actorUid: string;
  authorityLevel: AuthorityLevel;
  organizationId?: string | null;
  departmentId: string | null;
  assignedCount: number;
  openTasksCount: number;
  estimatedRouteDistanceKm: number;
  stops: Array<{
    stopNumber: number;
    issue: CivicIssue;
    distanceFromPrevKm: number;
  }>;
}

export interface ComplaintRoutingDecision {
  matched: boolean;
  routingStatus: IssueRoutingStatus;
  resultingStatus: IssueStatus;
  organizationId?: string;
  organizationName?: string;
  departmentId?: string;
  departmentName?: string;
  matchedRuleId?: string;
  reason: string;
}
