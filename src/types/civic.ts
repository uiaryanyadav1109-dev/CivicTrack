export type UserRole = 'citizen' | 'authority' | 'admin';

export type IssuePriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type IssueStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Verified'
  | 'Reopened';

export interface UserProfile {
  uid: string;
  fullName: string;
  role: UserRole;
  departmentId?: string;
  profileImage?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  departmentName: string;
  description: string;
  contactEmail: string;
  createdAt: string;
}

export interface IssueCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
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
  citizenId: string;
  citizenName: string;
  latitude: number;
  longitude: number;
  locationAddress: string;
  areaWard: string;
  priority: IssuePriority;
  status: IssueStatus;
  assignedDepartmentId?: string;
  assignedDepartmentName?: string;
  assignedAuthorityId?: string;
  officialRemarks?: string;
  supportCount: number;
  imageUrls: string[];
  beforeImageUrl?: string;
  afterImageUrl?: string;
  resolutionDescription?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  citizenVerified: boolean;
  verificationDate?: string;
  aiExplainabilitySummary?: string;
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
  comment: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  notificationType: 'status_update' | 'assignment' | 'resolution' | 'verification' | 'system';
  issueId?: string;
  isRead: boolean;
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

export interface AiCategorySuggestion {
  suggestedCategoryId: string;
  suggestedCategoryName: string;
  confidencePercent: number;
  rationale: string;
  advisoryNotice: string;
}

export interface AiTriageAnalysis {
  suggestedCategoryId: string;
  suggestedCategoryName: string;
  recommendedPriority: IssuePriority;
  severityRationale: string;
  summaryAnalysis: string;
  recommendedDepartment: string;
  suggestedActions: string[];
  potentialDuplicates: Array<{
    id: string;
    complaintNumber: string;
    title: string;
    similarityReason: string;
  }>;
  explainabilityNotice: string;
}

export interface AiInsightsReport {
  executiveSummary: string;
  recurringPatterns: Array<{
    patternTitle: string;
    affectedArea: string;
    evidenceNote: string;
  }>;
  actionableRecommendations: Array<{
    actionTitle: string;
    targetDepartment: string;
    rationale: string;
  }>;
  explainabilityNotice: string;
}
