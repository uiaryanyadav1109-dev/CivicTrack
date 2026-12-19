import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  BarChart3,
  Building2,
  ClipboardList,
  Cpu,
  Database,
  Download,
  Edit3,
  FileText,
  Flame,
  LayoutDashboard,
  Loader2,
  Power,
  Save,
  Settings,
  Shield,
  ShieldAlert,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { GettingStartedChecklist } from '../components/onboarding/GettingStartedChecklist';
import { CivicMap } from '../components/CivicMap';
import { StatCard } from '../components/StatCard';
import { PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import {
  AiCivicBriefingPanel,
  CivicAnalyticsFilterBar,
  ComplaintTrendChart,
  PriorityDistributionChart,
  ResolutionPerformanceChart,
  StatusDistributionChart,
} from '../components/AnalyticsCharts';
import {
  CivicPrintReportButton,
  CivicReportPrintView,
} from '../components/CivicReportPrintView';
import { FormField, SearchFilterBar, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  checkBackendHealth,
  downloadExecutiveAnalyticsCsv,
  fetchAdminAnalytics,
  generateAnalyticsAiSummary,
  invalidateAnalyticsCacheClient,
} from '../services/apiClient';
import {
  adminCreateCategory,
  adminCreateDepartment,
  adminDeleteDepartmentSafe,
  adminToggleUserActive,
  adminUpdateCategory,
  adminUpdateDepartment,
  adminUpdateUserRole,
  fetchAbuseReports,
  fetchAllAuthorities,
  fetchAllUsersForAdmin,
  fetchAppealsForContext,
  fetchAuditLogs,
  fetchCategories,
  fetchDepartments,
  fetchEscalations,
  fetchIssuesWithSource,
  fetchPlatformSettings,
  reviewAbuseReport,
  reviewCitizenAppeal,
  savePlatformSettings,
  seedDemonstrationDataToFirestore,
  updateEscalationStatus,
} from '../services/civicService';
import { computeCivicAnalytics } from '../utils/civicLogic';
import { DEFAULT_ANALYTICS_FILTERS } from '../utils/analyticsLogic';
import {
  canDepartmentBeDeleted,
  DEFAULT_PLATFORM_SETTINGS,
  isIssueOverdueWithSettings,
} from '../utils/authorityLogic';
import {
  INDIA_MUNICIPALITY_TYPES,
  INDIA_STATES_AND_UTS,
  type IndianMunicipalityType,
} from '../utils/indiaGeo';
import { formatIstDate } from '../utils/indiaFormat';
import type {
  AbuseReportRecord,
  AdminAnalyticsPayload,
  AnalyticsFilterState,
  AppealRecord,
  AuditLogEntry,
  AuthorityLevel,
  AuthorityMember,
  CivicAiInsightsSummary,
  CivicIssue,
  Department,
  EscalationRecord,
  IssueCategory,
  PlatformSettings,
  UserProfile,
  UserRole,
} from '../types/civic';

type AdminTab =
  | 'overview'
  | 'analytics'
  | 'users'
  | 'departments'
  | 'oversight'
  | 'moderation'
  | 'categories'
  | 'audit'
  | 'settings';

export default function AdminDashboardPage({
  initialTab = 'overview',
}: {
  initialTab?: AdminTab;
}) {
  const { firebaseUser, profile } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [analyticsFilters, setAnalyticsFilters] = useState<AnalyticsFilterState>(
    DEFAULT_ANALYTICS_FILTERS
  );
  const [adminAnalytics, setAdminAnalytics] = useState<AdminAnalyticsPayload | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [aiBriefing, setAiBriefing] = useState<CivicAiInsightsSummary | null>(null);
  const [aiBriefingLoading, setAiBriefingLoading] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [authorities, setAuthorities] = useState<AuthorityMember[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<IssueCategory[]>([]);
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [escalations, setEscalations] = useState<EscalationRecord[]>([]);
  const [abuseReports, setAbuseReports] = useState<AbuseReportRecord[]>([]);
  const [appeals, setAppeals] = useState<AppealRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [oversightMapFilter, setOversightMapFilter] = useState<'all' | 'unrouted' | 'escalated'>('all');
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [health, setHealth] = useState<{
    status: string;
    firebaseProjectId: string | null;
    geminiConfigured: boolean;
    emailConfigured?: boolean;
    mapProviderMode?: 'maptiler_enhanced' | 'esri_opentopo';
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // User management controls
  const [userSearch, setUserSearch] = useState('');
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editUserRole, setEditUserRole] = useState<UserRole>('citizen');
  const [editUserDept, setEditUserDept] = useState('');
  const [editUserLevel, setEditUserLevel] = useState<AuthorityLevel>('officer');
  const [editUserTitle, setEditUserTitle] = useState('Field Officer');

  // Department management state (India ULB scope)
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptEmail, setDeptEmail] = useState('');
  const [deptMunicipalityType, setDeptMunicipalityType] = useState<IndianMunicipalityType>('Municipal Corporation');
  const [deptStateUt, setDeptStateUt] = useState('');
  const [deptCityTown, setDeptCityTown] = useState('');
  const [deptWardCoverage, setDeptWardCoverage] = useState('');
  const [deptCatIds, setDeptCatIds] = useState<string[]>([]);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [editDeptHeadId, setEditDeptHeadId] = useState('');

  // Oversight filter state
  const [oversightSearch, setOversightSearch] = useState('');
  const [oversightFilter, setOversightFilter] = useState<'all' | 'overdue' | 'escalated'>('all');

  // Category form / edit state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catDeptId, setCatDeptId] = useState('');
  const [editingCat, setEditingCat] = useState<IssueCategory | null>(null);

  // Audit filters
  const [auditActorFilter, setAuditActorFilter] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditFromDate, setAuditFromDate] = useState('');

  // Settings saving
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    const [u, auths, d, c, iss, escs, abs, apls, logs, cfg, h] = await Promise.all([
      fetchAllUsersForAdmin().catch(() => []),
      fetchAllAuthorities().catch(() => []),
      fetchDepartments(),
      fetchCategories(),
      fetchIssuesWithSource(),
      fetchEscalations({ actorRole: 'admin' }).catch(() => []),
      fetchAbuseReports().catch(() => []),
      firebaseUser
        ? fetchAppealsForContext({ actorRole: 'admin', actorUid: firebaseUser.uid }).catch(() => [])
        : Promise.resolve([]),
      fetchAuditLogs().catch(() => []),
      fetchPlatformSettings(),
      checkBackendHealth().catch(() => null),
    ]);
    setUsers(u);
    setAuthorities(auths);
    setDepartments(d);
    setCategories(c);
    setIssues(iss.issues);
    setEscalations(escs);
    setAbuseReports(abs);
    setAppeals(apls);
    setAuditLogs(logs);
    setSettings(cfg);
    setHealth(h);
    setLoading(false);
  };

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    void loadAll();
  }, [firebaseUser?.uid]);

  useEffect(() => {
    if (tab !== 'analytics') return;
    let active = true;
    setAnalyticsLoading(true);
    const timer = setTimeout(() => {
      fetchAdminAnalytics(analyticsFilters)
        .then((res) => {
          if (!active) return;
          setAdminAnalytics(res);
          setAnalyticsLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setAnalyticsLoading(false);
          pushToast({
            title: 'Analytics fetch failed',
            message: err instanceof Error ? err.message : 'Unable to compute executive metrics.',
            variant: 'error',
          });
        });
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [tab, analyticsFilters, pushToast]);

  const handleGenerateExecutiveBriefing = async () => {
    setAiBriefingLoading(true);
    try {
      const report = await generateAnalyticsAiSummary(analyticsFilters);
      setAiBriefing(report);
    } catch (err) {
      pushToast({
        title: 'AI analytical summary unavailable',
        message: err instanceof Error ? err.message : 'Unable to generate executive briefing.',
        variant: 'error',
      });
    } finally {
      setAiBriefingLoading(false);
    }
  };

  const handleExportExecutiveCsv = async () => {
    setExportingCsv(true);
    try {
      await downloadExecutiveAnalyticsCsv(analyticsFilters);
      pushToast({ title: 'Executive analytics CSV downloaded', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Export failed',
        message: err instanceof Error ? err.message : 'Unable to download executive CSV.',
        variant: 'error',
      });
    } finally {
      setExportingCsv(false);
    }
  };

  const summary = useMemo(() => computeCivicAnalytics(issues), [issues]);
  const overdueIssues = useMemo(
    () => issues.filter((i) => isIssueOverdueWithSettings(i, settings)),
    [issues, settings]
  );
  const openEscalations = useMemo(
    () => escalations.filter((e) => e.status !== 'resolved'),
    [escalations]
  );

  const openUserRoleModal = (u: UserProfile) => {
    const authRec = authorities.find((a) => a.uid === u.uid);
    setEditingUser(u);
    setEditUserRole(u.role);
    setEditUserDept(u.departmentId || authRec?.departmentId || departments[0]?.id || '');
    setEditUserLevel(authRec?.authorityLevel || 'officer');
    setEditUserTitle(authRec?.title || 'Field Officer');
  };

  const handleSaveUserRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !editingUser) return;
    if (editUserRole === 'authority' && !editUserDept) {
      pushToast({
        title: 'Department required',
        message: 'Select a municipal department before assigning a Municipal Authority role.',
        variant: 'error',
      });
      return;
    }
    try {
      await adminUpdateUserRole({
        targetUser: editingUser,
        newRole: editUserRole,
        departmentId: editUserRole === 'authority' ? editUserDept : undefined,
        authorityLevel: editUserRole === 'authority' ? editUserLevel : undefined,
        title: editUserRole === 'authority' ? editUserTitle : undefined,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({
        title: `Updated ${editingUser.fullName} to ${editUserRole}`,
        variant: 'success',
      });
      setEditingUser(null);
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Role update failed',
        message: err instanceof Error ? err.message : 'Admin permission required.',
        variant: 'error',
      });
    }
  };

  const handleToggleUserStatus = async (u: UserProfile) => {
    if (!firebaseUser || !profile) return;
    try {
      await adminToggleUserActive({
        targetUser: u,
        isActive: !u.isActive,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({
        title: `${u.fullName} ${!u.isActive ? 'activated' : 'deactivated'}`,
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Status update failed',
        message: err instanceof Error ? err.message : 'Unable to toggle status.',
        variant: 'error',
      });
    }
  };

  const startEditDept = (d: Department) => {
    setEditingDept(d);
    setDeptName(d.departmentName);
    setDeptDesc(d.description);
    setDeptEmail(d.contactEmail);
    setDeptMunicipalityType(d.municipalityType || 'Municipal Corporation');
    setDeptStateUt(d.stateUt || '');
    setDeptCityTown(d.cityTown || '');
    setDeptWardCoverage(d.wardCoverage || '');
    setDeptCatIds(d.authorizedCategoryIds ?? []);
    setEditDeptHeadId(d.headOfficerId ?? '');
  };

  const resetDeptForm = () => {
    setEditingDept(null);
    setDeptName('');
    setDeptDesc('');
    setDeptEmail('');
    setDeptMunicipalityType('Municipal Corporation');
    setDeptStateUt('');
    setDeptCityTown('');
    setDeptWardCoverage('');
    setDeptCatIds([]);
    setEditDeptHeadId('');
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !deptName.trim() || !deptEmail.trim()) return;
    const headOfficer = authorities.find((a) => a.uid === editDeptHeadId);
    try {
      if (editingDept) {
        await adminUpdateDepartment({
          department: editingDept,
          departmentName: deptName,
          description: deptDesc,
          contactEmail: deptEmail,
          municipalityType: deptMunicipalityType,
          stateUt: deptStateUt,
          cityTown: deptCityTown,
          wardCoverage: deptWardCoverage,
          isActive: editingDept.isActive !== false,
          headOfficerId: headOfficer?.uid,
          headOfficerName: headOfficer?.officerName || headOfficer?.title,
          authorizedCategoryIds: deptCatIds,
          actorUid: firebaseUser.uid,
          actorName: profile.fullName,
        });
        pushToast({ title: 'Department updated', variant: 'success' });
      } else {
        await adminCreateDepartment({
          departmentName: deptName,
          description: deptDesc,
          contactEmail: deptEmail,
          municipalityType: deptMunicipalityType,
          stateUt: deptStateUt,
          cityTown: deptCityTown,
          wardCoverage: deptWardCoverage,
          authorizedCategoryIds: deptCatIds,
          headOfficerId: headOfficer?.uid,
          headOfficerName: headOfficer?.officerName || headOfficer?.title,
          actorUid: firebaseUser.uid,
          actorName: profile.fullName,
        });
        pushToast({ title: 'Department created', variant: 'success' });
      }
      resetDeptForm();
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Department action rejected',
        message: err instanceof Error ? err.message : 'Error saving department.',
        variant: 'error',
      });
    }
  };

  const handleToggleDeptActive = async (d: Department) => {
    if (!firebaseUser || !profile) return;
    try {
      await adminUpdateDepartment({
        department: d,
        departmentName: d.departmentName,
        description: d.description,
        contactEmail: d.contactEmail,
        isActive: d.isActive === false,
        headOfficerId: d.headOfficerId,
        headOfficerName: d.headOfficerName,
        authorizedCategoryIds: d.authorizedCategoryIds,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({
        title: `${d.departmentName} ${d.isActive === false ? 'activated' : 'deactivated'}`,
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Failed to update department',
        message: err instanceof Error ? err.message : 'Error updating status.',
        variant: 'error',
      });
    }
  };

  const handleDeleteDeptSafe = async (d: Department) => {
    if (!firebaseUser || !profile) return;
    const check = canDepartmentBeDeleted(d.id, issues);
    if (!check.allowed) {
      pushToast({
        title: 'Deletion blocked to protect historical complaints',
        message: check.reason,
        variant: 'error',
      });
      return;
    }
    try {
      await adminDeleteDepartmentSafe({
        department: d,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({ title: `Deleted ${d.departmentName}`, variant: 'success' });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Deletion failed',
        message: err instanceof Error ? err.message : 'Unable to delete department.',
        variant: 'error',
      });
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      if (editingCat) {
        await adminUpdateCategory({
          category: editingCat,
          name: catName,
          description: catDesc,
          icon: editingCat.icon || 'Construction',
          defaultDepartmentId: catDeptId || undefined,
          isActive: editingCat.isActive,
        });
        pushToast({ title: 'Category updated', variant: 'success' });
      } else {
        await adminCreateCategory({
          name: catName,
          description: catDesc,
          icon: 'Construction',
          defaultDepartmentId: catDeptId || undefined,
        });
        pushToast({ title: 'Category created', variant: 'success' });
      }
      setEditingCat(null);
      setCatName('');
      setCatDesc('');
      setCatDeptId('');
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Failed to save category',
        message: err instanceof Error ? err.message : 'Error saving category.',
        variant: 'error',
      });
    }
  };

  const handleToggleCategoryActive = async (c: IssueCategory) => {
    try {
      await adminUpdateCategory({
        category: c,
        name: c.name,
        description: c.description,
        icon: c.icon,
        defaultDepartmentId: c.defaultDepartmentId,
        isActive: !c.isActive,
      });
      pushToast({ title: `${c.name} ${!c.isActive ? 'activated' : 'deactivated'}`, variant: 'success' });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Category toggle failed',
        message: err instanceof Error ? err.message : 'Unable to update category.',
        variant: 'error',
      });
    }
  };

  const handleEscalationAction = async (
    esc: EscalationRecord,
    status: 'acknowledged' | 'resolved'
  ) => {
    if (!firebaseUser || !profile) return;
    try {
      await updateEscalationStatus({
        escalation: esc,
        status,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({ title: `Escalation ${esc.complaintNumber} ${status}`, variant: 'success' });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Escalation update failed',
        message: err instanceof Error ? err.message : 'Unable to update escalation.',
        variant: 'error',
      });
    }
  };

  const handleReviewAbuse = async (
    rep: AbuseReportRecord,
    status: 'reviewed_valid' | 'dismissed'
  ) => {
    if (!firebaseUser || !profile) return;
    try {
      await reviewAbuseReport({
        reportId: rep.id,
        status,
        reviewedBy: firebaseUser.uid,
        actorName: profile.fullName,
        resolutionNote:
          status === 'reviewed_valid'
            ? 'Verified by CivicTrack India admin moderation.'
            : 'Reviewed and dismissed as insufficient policy violation.',
      });
      pushToast({ title: `Abuse report marked ${status.replace('_', ' ')}`, variant: 'success' });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Moderation update failed',
        message: err instanceof Error ? err.message : 'Permission denied.',
        variant: 'error',
      });
    }
  };

  const handleAdminReviewAppeal = async (
    apl: AppealRecord,
    status: 'under_review' | 'upheld_reopened' | 'rejected'
  ) => {
    if (!firebaseUser || !profile) return;
    try {
      const linkedIssue = issues.find((i) => i.id === apl.issueId) ?? null;
      await reviewCitizenAppeal({
        appeal: apl,
        issue: linkedIssue,
        status,
        reviewedBy: firebaseUser.uid,
        reviewerName: profile.fullName,
        reviewerRole: 'admin',
        reviewNote:
          status === 'upheld_reopened'
            ? 'Admin oversight upheld citizen appeal and reopened issue.'
            : status === 'rejected'
            ? 'Admin oversight confirmed original departmental closure.'
            : 'Admin oversight reviewing submitted appeal evidence.',
      });
      pushToast({ title: `Appeal ${apl.complaintNumber} updated`, variant: 'success' });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Appeal update failed',
        message: err instanceof Error ? err.message : 'Unable to review appeal.',
        variant: 'error',
      });
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    setSavingSettings(true);
    try {
      const updated = await savePlatformSettings({
        settings: {
          id: 'global',
          criticalSlaHours: settings.criticalSlaHours,
          highSlaHours: settings.highSlaHours,
          mediumSlaHours: settings.mediumSlaHours,
          lowSlaHours: settings.lowSlaHours,
          inactivityEscalationHours: settings.inactivityEscalationHours,
          repeatedReopenThreshold: settings.repeatedReopenThreshold,
          autoEscalateCriticalAfterHours: settings.autoEscalateCriticalAfterHours,
          workingHoursPolicy: settings.workingHoursPolicy ?? '24x7_calendar',
          categorySlaOverrides: settings.categorySlaOverrides ?? [],
          notifyOnAssignment: settings.notifyOnAssignment,
          notifyOnEscalation: settings.notifyOnEscalation,
          notifyOnResolution: settings.notifyOnResolution,
          notifyOnReopen: settings.notifyOnReopen,
        },
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      setSettings(updated);
      pushToast({ title: 'Platform SLA & notification settings saved', variant: 'success' });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Failed to save settings',
        message: err instanceof Error ? err.message : 'Invalid SLA settings.',
        variant: 'error',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!firebaseUser || !profile) return;
    setSeeding(true);
    try {
      const count = await seedDemonstrationDataToFirestore({
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      await invalidateAnalyticsCacheClient();
      pushToast({
        title: `Seeded ${count} demonstration records to Firestore`,
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Seeding failed',
        message: err instanceof Error ? err.message : 'Unable to seed Firestore.',
        variant: 'error',
      });
    } finally {
      setSeeding(false);
    }
  };

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users;
    const q = userSearch.toLowerCase();
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredOversightIssues = useMemo(() => {
    return issues.filter((i) => {
      if (oversightFilter === 'overdue' && !isIssueOverdueWithSettings(i, settings)) return false;
      if (oversightFilter === 'escalated' && !i.escalated) return false;
      if (oversightSearch.trim()) {
        const q = oversightSearch.toLowerCase();
        return (
          i.complaintNumber.toLowerCase().includes(q) ||
          i.title.toLowerCase().includes(q) ||
          (i.assignedDepartmentName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [issues, oversightFilter, oversightSearch, settings]);

  const uniqueAuditActions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.action))).sort(),
    [auditLogs]
  );

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (auditActionFilter !== 'all' && log.action !== auditActionFilter) return false;
      if (
        auditActorFilter.trim() &&
        !log.actorName.toLowerCase().includes(auditActorFilter.toLowerCase()) &&
        !log.userId.toLowerCase().includes(auditActorFilter.toLowerCase())
      ) {
        return false;
      }
      if (auditFromDate) {
        const fromMs = Date.parse(auditFromDate);
        const logMs = Date.parse(log.createdAt);
        if (!Number.isNaN(fromMs) && !Number.isNaN(logMs) && logMs < fromMs) return false;
      }
      return true;
    });
  }, [auditLogs, auditActionFilter, auditActorFilter, auditFromDate]);

  return (
    <DashboardLayout
      title="Platform Governance & Administration"
      breadcrumb="CivicTrack / Admin / Control Plane"
      actions={
        <Link
          to="/authority/issues"
          className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
        >
          Open Complaint Workspace
        </Link>
      }
    >
      <div className="space-y-6">
        <GettingStartedChecklist />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Registered Accounts"
            value={users.length}
            icon={Users}
            sublabel={`${authorities.filter((a) => a.isActive).length} active authorities`}
          />
          <StatCard
            label="Municipal Departments"
            value={departments.filter((d) => d.isActive !== false).length}
            icon={Building2}
            sublabel={`${departments.length} total configured`}
          />
          <StatCard
            label="Open Escalations"
            value={openEscalations.length}
            icon={AlertOctagon}
            tone={openEscalations.length > 0 ? 'critical' : 'neutral'}
            sublabel={`${overdueIssues.length} overdue SLA tickets`}
          />
          <StatCard
            label="Resolution Rate"
            value={`${summary.resolutionRatePercent}%`}
            icon={Shield}
            tone="emerald"
            sublabel={`${summary.resolved} resolved of ${summary.total}`}
          />
        </div>

        {/* 9-Section Governance Navigation */}
        <div className="print:hidden flex flex-wrap gap-1 rounded-xl border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-1.5">
          {[
            { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard },
            { id: 'analytics' as const, label: 'Executive Analytics', icon: BarChart3 },
            { id: 'users' as const, label: 'Users & Authorities', icon: Users },
            { id: 'departments' as const, label: 'Departments (ULB)', icon: Building2 },
            { id: 'oversight' as const, label: 'Complaint Oversight', icon: ClipboardList },
            {
              id: 'moderation' as const,
              label: `Moderation & Appeals (${
                abuseReports.filter((r) => r.status === 'open').length +
                appeals.filter((a) => a.status === 'submitted').length
              })`,
              icon: ShieldAlert,
            },
            { id: 'categories' as const, label: 'Issue Categories', icon: Tag },
            { id: 'audit' as const, label: 'Audit Logs', icon: FileText },
            { id: 'settings' as const, label: 'SLA Settings & Seed', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'bg-[var(--ct-brand)] text-white'
                    : 'text-[#475569] dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <>
            {/* Executive Analytics & Civic Intelligence */}
            {tab === 'analytics' && (
              <div className="space-y-6">
                <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Executive Civic Intelligence &amp; Performance Analytics
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      Severity-weighted departmental accountability, officer workload balance, and
                      recurring hotspot trends.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={exportingCsv}
                      onClick={handleExportExecutiveCsv}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[var(--color-hover-background)] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                      <span>{exportingCsv ? 'Exporting...' : 'Export Executive CSV'}</span>
                    </button>
                    <CivicPrintReportButton label="Print Executive Report" />
                  </div>
                </div>

                <CivicAnalyticsFilterBar
                  filters={analyticsFilters}
                  onChange={setAnalyticsFilters}
                  onReset={() => setAnalyticsFilters({ ...DEFAULT_ANALYTICS_FILTERS })}
                  categories={adminAnalytics?.filterOptions.categories ?? []}
                  departments={adminAnalytics?.filterOptions.departments ?? []}
                  areas={adminAnalytics?.filterOptions.areas ?? []}
                  officers={adminAnalytics?.officerPerformance ?? []}
                />

                {analyticsLoading && !adminAnalytics ? (
                  <TableSkeleton rows={5} />
                ) : adminAnalytics ? (
                  <>
                    <CivicReportPrintView
                      title="Executive Municipal Governance & Analytics Report"
                      scopeLabel="Platform Administrator — City-Wide Scope"
                      payload={adminAnalytics}
                    />

                    <div className="print:hidden space-y-6">
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <StatCard
                          label="Filtered Complaints"
                          value={adminAnalytics.kpis.totalComplaints}
                          sublabel={
                            adminAnalytics.kpis.periodReceivedDeltaPercent !== null
                              ? `${adminAnalytics.kpis.periodReceivedDeltaPercent >= 0 ? '+' : ''}${adminAnalytics.kpis.periodReceivedDeltaPercent}% vs prior period`
                              : `${adminAnalytics.kpis.openComplaints} currently open`
                          }
                        />
                        <StatCard
                          label="Resolved & Verified"
                          value={adminAnalytics.kpis.resolvedComplaints}
                          tone="emerald"
                          sublabel={
                            adminAnalytics.kpis.citizenSatisfactionRatePercent !== null
                              ? `${adminAnalytics.kpis.citizenSatisfactionRatePercent}% verified satisfaction`
                              : 'Awaiting citizen verification'
                          }
                        />
                        <StatCard
                          label="Overdue & Critical"
                          value={adminAnalytics.kpis.overdueComplaints}
                          tone={adminAnalytics.kpis.overdueComplaints > 0 ? 'critical' : 'neutral'}
                          sublabel={`${adminAnalytics.kpis.criticalComplaints} critical open · ${adminAnalytics.kpis.reopenedComplaints} reopened`}
                        />
                        <StatCard
                          label="Avg Resolution Speed"
                          value={
                            adminAnalytics.kpis.avgResolutionHours > 0
                              ? `${adminAnalytics.kpis.avgResolutionHours} hrs`
                              : '—'
                          }
                          sublabel={`${adminAnalytics.kpis.resolutionSuccessRatePercent}% success rate`}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <section className="min-w-0 rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 lg:col-span-8">
                          <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            Complaint Lifecycle Trend ({analyticsFilters.granularity})
                          </h3>
                          <div className="mt-4">
                            <ComplaintTrendChart
                              data={adminAnalytics.trends}
                              granularity={analyticsFilters.granularity}
                            />
                          </div>
                        </section>

                        <section className="min-w-0 rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 lg:col-span-4 space-y-5">
                          <div>
                            <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              Status Pipeline
                            </h3>
                            <div className="mt-3">
                              <StatusDistributionChart data={adminAnalytics.byStatus} />
                            </div>
                          </div>
                          <div className="border-t border-slate-100 dark:border-[var(--ct-border)] pt-4">
                            <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              Priority Load
                            </h3>
                            <div className="mt-3">
                              <PriorityDistributionChart data={adminAnalytics.byPriority} />
                            </div>
                          </div>
                        </section>
                      </div>

                      {/* Severity-Weighted Department Performance Table */}
                      <section className="overflow-hidden rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)]">
                        <div className="border-b border-slate-200 dark:border-[var(--ct-border)] px-5 py-4">
                          <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            Department Performance &amp; Severity-Weighted Workload
                          </h3>
                          <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                            Complexity-adjusted load ensures departments handling severe emergencies
                            are evaluated fairly alongside turnaround speed.
                          </p>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-[#475569] dark:text-slate-400">
                                <th className="px-4 py-3">Department</th>
                                <th className="px-4 py-3 text-right">Assigned</th>
                                <th className="px-4 py-3 text-right">Resolved</th>
                                <th className="px-4 py-3 text-right">Overdue</th>
                                <th className="px-4 py-3 text-right">Avg Hours</th>
                                <th className="px-4 py-3 text-right">Severity Score</th>
                                <th className="px-4 py-3 text-right">Rate</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                              {adminAnalytics.departmentPerformance.map((row) => (
                                <tr
                                  key={row.departmentId}
                                  className="hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]/60"
                                >
                                  <td className="px-4 py-3">
                                    <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                      {row.departmentName}
                                    </p>
                                    <p className="text-[11px] text-[#475569] dark:text-slate-400">
                                      {row.contextNote}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                    {row.totalAssigned}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                                    {row.resolvedCount}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#DC2626] dark:text-red-400">
                                    {row.overdueCount}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                    {row.avgResolutionHours > 0 ? `${row.avgResolutionHours}h` : '—'}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                    {row.severityWeightedLoad} ({row.workloadSharePercent}%)
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                                    {row.resolutionRatePercent}%
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </section>

                      {/* Officer Workload Insights (Operational Metrics Only) */}
                      <section className="overflow-hidden rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)]">
                        <div className="border-b border-slate-200 dark:border-[var(--ct-border)] px-5 py-4">
                          <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            Officer Workload &amp; Handling Insights (
                            {adminAnalytics.officerPerformance.length})
                          </h3>
                          <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                            {adminAnalytics.officerScopeNotice}
                          </p>
                        </div>
                        {adminAnalytics.officerPerformance.length === 0 ? (
                          <p className="p-5 text-xs text-[#475569] dark:text-slate-400">
                            No officer assignments recorded in the active filter scope.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-[#475569] dark:text-slate-400">
                                  <th className="px-4 py-3">Officer</th>
                                  <th className="px-4 py-3">Department</th>
                                  <th className="px-4 py-3 text-right">Assigned</th>
                                  <th className="px-4 py-3 text-right">Completed</th>
                                  <th className="px-4 py-3 text-right">Pending</th>
                                  <th className="px-4 py-3 text-right">Overdue</th>
                                  <th className="px-4 py-3 text-right">Avg Handling</th>
                                  <th className="px-4 py-3 text-right">Workload Share</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                                {adminAnalytics.officerPerformance.map((off) => (
                                  <tr
                                    key={off.officerId}
                                    className="hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]/60"
                                  >
                                    <td className="px-4 py-3">
                                      <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                        {off.officerName}
                                      </p>
                                      <p className="text-[11px] capitalize text-[#475569] dark:text-slate-400">
                                        {off.authorityLevel.replace('_', ' ')}
                                      </p>
                                    </td>
                                    <td className="px-4 py-3 text-[#475569] dark:text-slate-400">
                                      {off.departmentName}
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                      {off.assignedCount}
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                                      {off.completedCount}
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                      {off.pendingCount}
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#DC2626] dark:text-red-400">
                                      {off.overdueCount}
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                      {off.avgHandlingHours > 0 ? `${off.avgHandlingHours}h` : '—'}
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                      {off.workloadPercent}%
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </section>

                      {/* Category Speed + Recurring Hotspots */}
                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
                          <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            Category Resolution &amp; Turnaround
                          </h3>
                          <div className="mt-4">
                            <ResolutionPerformanceChart data={adminAnalytics.byCategory} />
                          </div>
                        </section>

                        <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
                          <div className="flex items-center gap-2">
                            <Flame className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                            <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              Recurring Civic Hotspots ({adminAnalytics.recurringHotspots.length})
                            </h3>
                          </div>
                          <div className="mt-4 space-y-2.5">
                            {adminAnalytics.recurringHotspots.length === 0 ? (
                              <p className="text-xs text-[#475569] dark:text-slate-400">
                                No recurring multi-incident hotspots under current filters.
                              </p>
                            ) : (
                              adminAnalytics.recurringHotspots.map((spot) => (
                                <div
                                  key={spot.id}
                                  className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-3 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                    <span>
                                      {spot.areaWard} · {spot.categoryName}
                                    </span>
                                    <span className="font-mono text-amber-900 dark:text-amber-300 tabular-nums">
                                      {spot.incidentCount} cases ({spot.unresolvedCount} open)
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[#475569] dark:text-slate-400">
                                    {spot.observation}
                                  </p>
                                </div>
                              ))
                            )}
                          </div>
                        </section>
                      </div>

                      {/* Gemini Analytical Briefing */}
                      <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Cpu className="h-5 w-5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                            <div>
                              <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                Gemini Analytical Executive Briefing
                              </h3>
                              <p className="text-xs text-[#475569] dark:text-slate-400">
                                Synthesized strictly from aggregated dashboard KPIs, hotspots, and
                                severity-weighted department summaries (zero PII transmitted).
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={aiBriefingLoading}
                            onClick={handleGenerateExecutiveBriefing}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                          >
                            {aiBriefingLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            <span>
                              {aiBriefingLoading
                                ? 'Analyzing Metrics...'
                                : 'Generate Executive AI Summary'}
                            </span>
                          </button>
                        </div>

                        {aiBriefing && <AiCivicBriefingPanel briefing={aiBriefing} />}
                      </section>
                    </div>
                  </>
                ) : null}
              </div>
            )}
            {/* 1. Overview Section */}
            {tab === 'overview' && (
              <div className="space-y-6">
                <section className="overflow-hidden rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)]">
                  <div className="border-b border-slate-200 dark:border-[var(--ct-border)] px-5 py-4">
                    <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Departmental Resolution &amp; SLA Performance
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-xs font-medium text-[#475569] dark:text-slate-400">
                          <th className="px-4 py-3">Department</th>
                          <th className="px-4 py-3">Head Officer</th>
                          <th className="px-4 py-3">Officers</th>
                          <th className="px-4 py-3">Assigned</th>
                          <th className="px-4 py-3">Overdue</th>
                          <th className="px-4 py-3">Resolved</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                        {departments.map((d) => {
                          const dIssues = issues.filter((i) => i.assignedDepartmentId === d.id);
                          const dResolved = dIssues.filter(
                            (i) => i.status === 'Resolved' || i.status === 'Verified'
                          ).length;
                          const dOverdue = dIssues.filter((i) =>
                            isIssueOverdueWithSettings(i, settings)
                          ).length;
                          const dOfficers = authorities.filter(
                            (a) => a.departmentId === d.id && a.isActive
                          ).length;
                          return (
                            <tr
                              key={d.id}
                              className="hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]/60"
                            >
                              <td className="px-4 py-3">
                                <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                                  {d.departmentName}
                                </p>
                                <p className="text-xs text-[#475569] dark:text-slate-400">
                                  {d.isActive === false ? 'Deactivated' : 'Active'}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-xs text-[#475569] dark:text-slate-400">
                                {d.headOfficerName || 'Unassigned'}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#0F172A] dark:text-slate-200">
                                {dOfficers}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#0F172A] dark:text-slate-200">
                                {dIssues.length}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#DC2626] dark:text-red-400">
                                {dOverdue}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                                {dResolved}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* 2. Users & Authorities Management */}
            {tab === 'users' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--color-selection-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] px-4 py-3 text-xs text-[#475569] dark:text-slate-400">
                  <strong className="text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                    RBAC Enforcement:
                  </strong>{' '}
                  Citizens cannot self-register as municipal authorities or admins. Only verified
                  administrators may promote accounts, assign department membership, or designate
                  Department Heads.
                </div>

                <SearchFilterBar
                  search={userSearch}
                  onSearchChange={setUserSearch}
                  placeholder="Search by user name, role, or UID..."
                />

                <section className="overflow-hidden rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-xs font-medium text-[#475569] dark:text-slate-400">
                          <th className="px-4 py-3">User</th>
                          <th className="px-4 py-3">Role &amp; Level</th>
                          <th className="px-4 py-3">Department</th>
                          <th className="px-4 py-3">Account</th>
                          <th className="px-4 py-3 text-right">Governance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                        {filteredUsers.map((u) => {
                          const authInfo = authorities.find((a) => a.uid === u.uid);
                          return (
                            <tr
                              key={u.uid}
                              className="hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]/60"
                            >
                              <td className="px-4 py-3">
                                <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                                  {u.fullName}
                                </p>
                                <p className="font-mono text-xs text-[#475569] dark:text-slate-400">
                                  {u.uid.slice(0, 16)}...
                                </p>
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <span className="font-semibold capitalize text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                                  {u.role}
                                </span>
                                {u.role === 'authority' && authInfo && (
                                  <p className="text-[#475569] dark:text-slate-400">
                                    {authInfo.authorityLevel.replace('_', ' ')} · {authInfo.title}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs text-[#475569] dark:text-slate-400">
                                {departments.find((d) => d.id === u.departmentId)?.departmentName ||
                                  '—'}
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <span
                                  className={
                                    u.isActive
                                      ? 'font-semibold text-[#10B981] dark:text-[var(--ct-accent)]'
                                      : 'font-semibold text-[#DC2626] dark:text-red-400'
                                  }
                                >
                                  {u.isActive ? 'Active' : 'Deactivated'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex flex-wrap justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openUserRoleModal(u)}
                                    className="min-h-[36px] rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-2.5 py-1 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:hover:bg-[var(--ct-surface-subtle)]"
                                  >
                                    Role / Dept
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleUserStatus(u)}
                                    className="min-h-[36px] rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-2.5 py-1 text-xs font-medium text-[#475569] dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                                  >
                                    {u.isActive ? 'Deactivate' : 'Activate'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                {editingUser && (
                  <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[1px] p-0 sm:items-center sm:p-4">
                    <form
                      onSubmit={handleSaveUserRole}
                      className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 ct-safe-pb shadow-xl sm:rounded-xl sm:p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
                    >
                      <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Assign Role &amp; Authority Scope: {editingUser.fullName}
                      </h3>
                      <FormField label="System Role" htmlFor="edit-user-role">
                        <select
                          id="edit-user-role"
                          value={editUserRole}
                          onChange={(e) => setEditUserRole(e.target.value as UserRole)}
                          className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                        >
                          <option value="citizen">Citizen</option>
                          <option value="authority">Municipal Authority</option>
                          <option value="admin">Platform Administrator</option>
                        </select>
                      </FormField>

                      {editUserRole === 'authority' && (
                        <>
                          <FormField label="Municipal Department" htmlFor="edit-user-dept">
                            <select
                              id="edit-user-dept"
                              value={editUserDept}
                              onChange={(e) => setEditUserDept(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                            >
                              {departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.departmentName}
                                </option>
                              ))}
                            </select>
                          </FormField>

                          <FormField label="Authority Level" htmlFor="edit-user-level">
                            <select
                              id="edit-user-level"
                              value={editUserLevel}
                              onChange={(e) => setEditUserLevel(e.target.value as AuthorityLevel)}
                              className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                            >
                              <option value="officer">Field Officer (Inspect &amp; Resolve)</option>
                              <option value="department_head">
                                Department Head (Assign Officers &amp; Override Priority)
                              </option>
                            </select>
                          </FormField>

                          <FormField label="Official Title" htmlFor="edit-user-title">
                            <input
                              id="edit-user-title"
                              value={editUserTitle}
                              onChange={(e) => setEditUserTitle(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                            />
                          </FormField>
                        </>
                      )}

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setEditingUser(null)}
                          className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-4 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                        >
                          Save Authority Assignment
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* 3. Departments Governance */}
            {tab === 'departments' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-5 lg:col-span-5">
                  <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {editingDept
                      ? `Edit ${editingDept.departmentName}`
                      : 'Create Municipal Department'}
                  </h2>
                  <form onSubmit={handleSaveDept} className="mt-4 space-y-3.5">
                    <FormField label="Department Name" htmlFor="dept-name" required>
                      <input
                        id="dept-name"
                        value={deptName}
                        onChange={(e) => setDeptName(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <FormField label="Contact Email" htmlFor="dept-email" required>
                      <input
                        id="dept-email"
                        type="email"
                        value={deptEmail}
                        onChange={(e) => setDeptEmail(e.target.value)}
                        required
                        placeholder="roads@bbmp.civictrack.in"
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField label="ULB Type" htmlFor="dept-ulb-type">
                        <select
                          id="dept-ulb-type"
                          value={deptMunicipalityType}
                          onChange={(e) =>
                            setDeptMunicipalityType(e.target.value as IndianMunicipalityType)
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                        >
                          {INDIA_MUNICIPALITY_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </FormField>
                      <FormField label="State / UT" htmlFor="dept-state">
                        <select
                          id="dept-state"
                          value={deptStateUt}
                          onChange={(e) => setDeptStateUt(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                        >
                          <option value="">All India / Pan-City</option>
                          {INDIA_STATES_AND_UTS.map((st) => (
                            <option key={st.code} value={st.name}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </FormField>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField label="City / Town / ULB Name" htmlFor="dept-city">
                        <input
                          id="dept-city"
                          value={deptCityTown}
                          onChange={(e) => setDeptCityTown(e.target.value)}
                          placeholder="e.g. Bengaluru (BBMP)"
                          className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                        />
                      </FormField>
                      <FormField label="Ward Coverage" htmlFor="dept-wards">
                        <input
                          id="dept-wards"
                          value={deptWardCoverage}
                          onChange={(e) => setDeptWardCoverage(e.target.value)}
                          placeholder="e.g. Zones East & South"
                          className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                        />
                      </FormField>
                    </div>
                    <FormField label="Assign Department Head" htmlFor="dept-head">
                      <select
                        id="dept-head"
                        value={editDeptHeadId}
                        onChange={(e) => setEditDeptHeadId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      >
                        <option value="">Unassigned</option>
                        {authorities.map((a) => (
                          <option key={a.uid} value={a.uid}>
                            {a.officerName || a.title} ({a.departmentId})
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label="Authorized Categories" htmlFor="dept-cats">
                      <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] p-2.5 text-xs text-[#0F172A] dark:text-slate-200">
                        {categories.map((cat) => (
                          <label key={cat.id} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={deptCatIds.includes(cat.id)}
                              onChange={(e) =>
                                setDeptCatIds((prev) =>
                                  e.target.checked
                                    ? [...prev, cat.id]
                                    : prev.filter((id) => id !== cat.id)
                                )
                              }
                            />
                            <span>{cat.name}</span>
                          </label>
                        ))}
                      </div>
                    </FormField>
                    <FormField label="Scope Description" htmlFor="dept-desc">
                      <textarea
                        id="dept-desc"
                        rows={2}
                        value={deptDesc}
                        onChange={(e) => setDeptDesc(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                      >
                        {editingDept ? 'Save Department Changes' : 'Create Department'}
                      </button>
                      {editingDept && (
                        <button
                          type="button"
                          onClick={resetDeptForm}
                          className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </section>

                <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-5 lg:col-span-7">
                  <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Municipal Departments ({departments.length})
                  </h2>
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                    {departments.map((d) => {
                      const delCheck = canDepartmentBeDeleted(d.id, issues);
                      return (
                        <div key={d.id} className="py-3.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                  {d.departmentName}
                                </p>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    d.isActive === false
                                      ? 'bg-slate-100 dark:bg-[var(--ct-surface-subtle)] text-[#475569] dark:text-slate-400'
                                      : 'bg-[var(--color-selection-background)] dark:bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:text-[var(--ct-accent)]'
                                  }`}
                                >
                                  {d.isActive === false ? 'Inactive' : 'Active'}
                                </span>
                              </div>
                              <p className="text-xs text-[#475569] dark:text-slate-400">
                                {d.contactEmail} · Head: {d.headOfficerName || 'Unassigned'} ·{' '}
                                {delCheck.referencedCount} linked issues
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEditDept(d)}
                                title="Edit department"
                                className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] p-1.5 text-[#475569] dark:text-slate-400 hover:text-[var(--ct-accent)] dark:hover:text-emerald-400"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleDeptActive(d)}
                                title={d.isActive === false ? 'Activate' : 'Deactivate'}
                                className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] p-1.5 text-[#475569] dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400"
                              >
                                <Power className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDeptSafe(d)}
                                title={
                                  delCheck.allowed ? 'Delete empty department' : delCheck.reason
                                }
                                className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] p-1.5 text-[#475569] dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                            {d.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* 4. Complaint Oversight & Escalation Governance */}
            {tab === 'oversight' && (
              <div className="space-y-6">
                <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Platform Geographic Oversight &amp; Routing Coverage Map
                      </h2>
                      <p className="text-xs text-[#475569] dark:text-slate-400">
                        Inspect complaint distribution, unrouted complaints awaiting authority assignment, and escalated hotspots across India.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All (${issues.length})` },
                          {
                            id: 'unrouted',
                            label: `Unrouted (${
                              issues.filter(
                                (i) =>
                                  i.status === 'Awaiting Authority Routing' ||
                                  !i.assignedDepartmentId
                              ).length
                            })`,
                          },
                          {
                            id: 'escalated',
                            label: `Escalated (${issues.filter((i) => Boolean(i.escalated)).length})`,
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setOversightMapFilter(opt.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            oversightMapFilter === opt.id
                              ? 'bg-[var(--ct-brand)] text-white dark:bg-[var(--ct-brand)]'
                              : 'border border-slate-200 dark:border-[var(--ct-border)] text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <CivicMap
                    issues={issues.filter((i) => {
                      if (oversightMapFilter === 'unrouted') {
                        return i.status === 'Awaiting Authority Routing' || !i.assignedDepartmentId;
                      }
                      if (oversightMapFilter === 'escalated') {
                        return Boolean(i.escalated);
                      }
                      return true;
                    })}
                    authorityMode
                    enableClustering
                    allowEmptyClickReport={false}
                    emptyMessage="No complaints match this oversight map filter."
                    heightClass="h-[380px] lg:h-[480px]"
                  />
                </section>
                {openEscalations.length > 0 && (
                  <section className="rounded-xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-[var(--ct-surface)] p-5">
                    <h2 className="font-display text-base font-semibold text-[#DC2626] dark:text-red-400">
                      Active Escalations Requiring Oversight ({openEscalations.length})
                    </h2>
                    <div className="mt-3 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                      {openEscalations.map((esc) => (
                        <div
                          key={esc.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              <span className="font-mono text-[#DC2626] dark:text-red-400">
                                {esc.complaintNumber}
                              </span>{' '}
                              · Level {esc.level} · {esc.departmentId}
                            </p>
                            <p className="text-[#475569] dark:text-slate-400">{esc.reason}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {esc.status === 'open' && (
                              <button
                                type="button"
                                onClick={() => handleEscalationAction(esc, 'acknowledged')}
                                className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-3 py-1.5 font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                              >
                                Acknowledge
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleEscalationAction(esc, 'resolved')}
                              className="rounded-lg bg-[var(--ct-brand)] px-3 py-1.5 font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                            >
                              Mark Escalation Resolved
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <SearchFilterBar
                  search={oversightSearch}
                  onSearchChange={setOversightSearch}
                  placeholder="Search any complaint number, title, or department..."
                >
                  <select
                    aria-label="Filter oversight queue"
                    value={oversightFilter}
                    onChange={(e) =>
                      setOversightFilter(e.target.value as 'all' | 'overdue' | 'escalated')
                    }
                    className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                  >
                    <option value="all">All Complaints ({issues.length})</option>
                    <option value="overdue">Overdue SLA ({overdueIssues.length})</option>
                    <option value="escalated">
                      Escalated ({issues.filter((i) => i.escalated).length})
                    </option>
                  </select>
                </SearchFilterBar>

                <section className="overflow-hidden rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-xs font-medium text-[#475569] dark:text-slate-400">
                          <th className="px-4 py-3">Complaint ID</th>
                          <th className="px-4 py-3">Issue &amp; Department</th>
                          <th className="px-4 py-3">Priority</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                        {filteredOversightIssues.slice(0, 25).map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]/60"
                          >
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              <Link to={`/issues/${item.id}`} className="hover:underline">
                                {item.complaintNumber}
                              </Link>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                                {item.title}
                              </p>
                              <p className="text-xs text-[#475569] dark:text-slate-400">
                                {item.assignedDepartmentName || 'Unassigned'}
                                {item.assignedOfficerName
                                  ? ` · Officer: ${item.assignedOfficerName}`
                                  : ''}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <PriorityIndicator priority={item.priority} />
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={item.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Link
                                to={`/authority/issues?issueId=${encodeURIComponent(item.id)}`}
                                className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-3 py-1.5 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:hover:bg-[var(--ct-surface-subtle)]"
                              >
                                Reassign / Manage
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* 5. Moderation & Citizen Appeals */}
            {tab === 'moderation' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-5">
                  <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Abuse &amp; Spam Reports Queue ({abuseReports.length})
                  </h2>
                  <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                    Flagged issues or public comments submitted by community members for review.
                  </p>
                  {abuseReports.length === 0 ? (
                    <p className="mt-4 text-xs text-[#475569] dark:text-slate-400">
                      No abuse reports submitted.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                      {abuseReports.map((rep) => (
                        <div key={rep.id} className="py-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              to={`/issues/${rep.issueId}`}
                              className="font-mono font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline"
                            >
                              {rep.complaintNumber || rep.issueId} · {rep.reason.replace('_', ' ')}
                            </Link>
                            <span className="rounded-md bg-slate-100 dark:bg-[var(--ct-surface-subtle)] px-2 py-0.5 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {rep.status.replace('_', ' ')}
                            </span>
                          </div>
                          <p className="text-[#0F172A] dark:text-slate-200">{rep.details}</p>
                          <p className="text-[#475569] dark:text-slate-400">
                            Reported by {rep.reporterName} · {formatIstDate(rep.createdAt, true)}
                          </p>
                          {rep.status === 'open' && (
                            <div className="flex gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleReviewAbuse(rep, 'reviewed_valid')}
                                className="rounded-md bg-[var(--ct-brand)] px-2.5 py-1 font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                              >
                                Confirm Valid
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReviewAbuse(rep, 'dismissed')}
                                className="rounded-md border border-slate-200 dark:border-[var(--ct-border)] px-2.5 py-1 font-medium text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                              >
                                Dismiss
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-5">
                  <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Citizen Appeals Oversight ({appeals.length})
                  </h2>
                  <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                    Formal re-review escalations when citizens dispute a closed/resolved ticket.
                  </p>
                  {appeals.length === 0 ? (
                    <p className="mt-4 text-xs text-[#475569] dark:text-slate-400">
                      No citizen appeals submitted.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                      {appeals.map((apl) => (
                        <div key={apl.id} className="py-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              to={`/issues/${apl.issueId}`}
                              className="font-mono font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline"
                            >
                              {apl.complaintNumber}
                            </Link>
                            <span className="rounded-md bg-slate-100 dark:bg-[var(--ct-surface-subtle)] px-2 py-0.5 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {apl.status.replace('_', ' ')}
                            </span>
                          </div>
                          <p className="text-[#0F172A] dark:text-slate-200">{apl.reason}</p>
                          <p className="text-[#475569] dark:text-slate-400">
                            Citizen: {apl.citizenName} · {formatIstDate(apl.createdAt, true)}
                          </p>
                          {(apl.status === 'submitted' || apl.status === 'under_review') && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleAdminReviewAppeal(apl, 'upheld_reopened')}
                                className="rounded-md bg-[var(--ct-brand)] px-2.5 py-1 font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                              >
                                Uphold &amp; Reopen
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdminReviewAppeal(apl, 'rejected')}
                                className="rounded-md border border-red-200 dark:border-red-900/60 px-2.5 py-1 font-semibold text-[#DC2626] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                              >
                                Reject Appeal
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* 6. Category Management */}
            {tab === 'categories' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-5 lg:col-span-5">
                  <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {editingCat ? `Edit ${editingCat.name}` : 'Add Issue Category'}
                  </h2>
                  <form onSubmit={handleSaveCategory} className="mt-4 space-y-3.5">
                    <FormField label="Category Name" htmlFor="cat-name" required>
                      <input
                        id="cat-name"
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <FormField label="Default Department" htmlFor="cat-dept">
                      <select
                        id="cat-dept"
                        value={catDeptId}
                        onChange={(e) => setCatDeptId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      >
                        <option value="">None</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.departmentName}
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label="Description" htmlFor="cat-desc">
                      <textarea
                        id="cat-desc"
                        rows={2}
                        value={catDesc}
                        onChange={(e) => setCatDesc(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                      >
                        {editingCat ? 'Update Category' : 'Add Category'}
                      </button>
                      {editingCat && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(null);
                            setCatName('');
                            setCatDesc('');
                            setCatDeptId('');
                          }}
                          className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </section>

                <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-5 lg:col-span-7">
                  <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Issue Taxonomy ({categories.length})
                  </h2>
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                    {categories.map((c) => (
                      <div key={c.id} className="flex items-start justify-between gap-3 py-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {c.name}
                            </p>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                c.isActive
                                  ? 'bg-[var(--color-selection-background)] dark:bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:text-[var(--ct-accent)]'
                                  : 'bg-slate-100 dark:bg-[var(--ct-surface-subtle)] text-[#475569] dark:text-slate-400'
                              }`}
                            >
                              {c.isActive ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                            {c.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(c);
                              setCatName(c.name);
                              setCatDesc(c.description);
                              setCatDeptId(c.defaultDepartmentId || '');
                            }}
                            className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] p-1.5 text-[#475569] dark:text-slate-400 hover:text-[var(--ct-accent)] dark:hover:text-emerald-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleCategoryActive(c)}
                            className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-2.5 py-1 text-xs font-medium text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                          >
                            {c.isActive ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* 7. Audit Logs */}
            {tab === 'audit' && (
              <div className="space-y-4">
                <SearchFilterBar
                  search={auditActorFilter}
                  onSearchChange={setAuditActorFilter}
                  placeholder="Filter by actor name or UID..."
                >
                  <select
                    aria-label="Filter by audit action"
                    value={auditActionFilter}
                    onChange={(e) => setAuditActionFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                  >
                    <option value="all">All Actions</option>
                    {uniqueAuditActions.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    aria-label="From date"
                    value={auditFromDate}
                    onChange={(e) => setAuditFromDate(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </SearchFilterBar>

                <section className="overflow-hidden rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)]">
                  <div className="border-b border-slate-200 dark:border-[var(--ct-border)] px-5 py-4">
                    <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Immutable Security &amp; Governance Audit Trail ({filteredAuditLogs.length})
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-xs font-medium text-[#475569] dark:text-slate-400">
                          <th className="px-4 py-3">Timestamp</th>
                          <th className="px-4 py-3">Actor</th>
                          <th className="px-4 py-3">Action</th>
                          <th className="px-4 py-3">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                        {filteredAuditLogs.map((log) => (
                          <tr
                            key={log.id}
                            className="hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]/60"
                          >
                            <td className="px-4 py-3 font-mono text-xs text-[#475569] dark:text-slate-400 tabular-nums">
                              {formatIstDate(log.createdAt, true)}
                            </td>
                            <td className="px-4 py-3 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                              {log.actorName}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                              {log.action}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#475569] dark:text-slate-400">
                              {log.details || `${log.entityType} (${log.entityId})`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* 8. Platform Settings & Seeding */}
            {tab === 'settings' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleSaveSettings}
                  className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 space-y-5"
                >
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Configurable SLA Deadlines &amp; Escalation Rules
                    </h2>
                    <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                      Saved to Firestore and applied live across Authority escalation triggers and
                      SLA monitors.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <FormField label="Critical SLA (hours)" htmlFor="sla-crit">
                      <input
                        id="sla-crit"
                        type="number"
                        min={1}
                        max={720}
                        value={settings.criticalSlaHours}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, criticalSlaHours: Number(e.target.value) }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <FormField label="High SLA (hours)" htmlFor="sla-high">
                      <input
                        id="sla-high"
                        type="number"
                        min={1}
                        max={1440}
                        value={settings.highSlaHours}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, highSlaHours: Number(e.target.value) }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <FormField label="Medium SLA (hours)" htmlFor="sla-med">
                      <input
                        id="sla-med"
                        type="number"
                        min={1}
                        max={2160}
                        value={settings.mediumSlaHours}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, mediumSlaHours: Number(e.target.value) }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <FormField label="Low SLA (hours)" htmlFor="sla-low">
                      <input
                        id="sla-low"
                        type="number"
                        min={1}
                        max={4320}
                        value={settings.lowSlaHours}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, lowSlaHours: Number(e.target.value) }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <FormField label="Inactivity Escalation (hours)" htmlFor="sla-idle">
                      <input
                        id="sla-idle"
                        type="number"
                        min={1}
                        max={1440}
                        value={settings.inactivityEscalationHours}
                        onChange={(e) =>
                          setSettings((s) => ({
                            ...s,
                            inactivityEscalationHours: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <FormField label="Critical Unreviewed Cap (hours)" htmlFor="sla-crit-unrev">
                      <input
                        id="sla-crit-unrev"
                        type="number"
                        min={1}
                        max={168}
                        value={settings.autoEscalateCriticalAfterHours}
                        onChange={(e) =>
                          setSettings((s) => ({
                            ...s,
                            autoEscalateCriticalAfterHours: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <FormField label="Repeated Reopen Threshold" htmlFor="sla-reopen">
                      <input
                        id="sla-reopen"
                        type="number"
                        min={1}
                        max={20}
                        value={settings.repeatedReopenThreshold}
                        onChange={(e) =>
                          setSettings((s) => ({
                            ...s,
                            repeatedReopenThreshold: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                  </div>

                  <div className="grid gap-4 border-t border-slate-100 dark:border-[var(--ct-border)] pt-4 sm:grid-cols-2">
                    <FormField
                      label="India Working-Hours SLA Policy"
                      htmlFor="sla-policy"
                      hint="Critical emergencies always remain 24x7."
                    >
                      <select
                        id="sla-policy"
                        value={settings.workingHoursPolicy ?? '24x7_calendar'}
                        onChange={(e) =>
                          setSettings((s) => ({
                            ...s,
                            workingHoursPolicy: e.target.value as
                              | '24x7_calendar'
                              | 'working_hours_ist',
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      >
                        <option value="24x7_calendar">24x7 Calendar Hours (Continuous)</option>
                        <option value="working_hours_ist">
                          Municipal Working Days IST (Excludes Sat/Sun for non-Critical)
                        </option>
                      </select>
                    </FormField>
                  </div>

                  <div className="grid gap-3 border-t border-slate-100 dark:border-[var(--ct-border)] pt-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                    {[
                      { key: 'notifyOnAssignment' as const, label: 'Notify on Officer Assignment' },
                      { key: 'notifyOnEscalation' as const, label: 'Notify on Escalations' },
                      { key: 'notifyOnResolution' as const, label: 'Notify Citizen on Resolution' },
                      { key: 'notifyOnReopen' as const, label: 'Notify Department on Reopen' },
                    ].map((pref) => (
                      <label
                        key={pref.key}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2.5"
                      >
                        <input
                          type="checkbox"
                          checked={settings[pref.key]}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, [pref.key]: e.target.checked }))
                          }
                        />
                        <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                          {pref.label}
                        </span>
                      </label>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    <span>
                      {savingSettings ? 'Saving Settings...' : 'Save SLA & Notification Policy'}
                    </span>
                  </button>
                </form>

                <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Backend Integrations &amp; Demonstration Seed
                    </h2>
                    <p className="mt-1 text-sm text-[#475569] dark:text-slate-400">
                      Inspect live Firebase/Gemini environment readiness and populate Firestore with
                      municipal departments, categories, and sample civic issues.
                    </p>
                  </div>

                  <dl className="grid gap-4 rounded-xl border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                    <div>
                      <dt className="text-xs text-[#475569] dark:text-slate-400">
                        Firebase Project ID
                      </dt>
                      <dd className="mt-1 font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {health?.firebaseProjectId || 'Not configured'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#475569] dark:text-slate-400">
                        Gemini Server Integration
                      </dt>
                      <dd className="mt-1 font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        {health?.geminiConfigured
                          ? 'Configured (Server-side)'
                          : 'Missing GEMINI_API_KEY'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#475569] dark:text-slate-400">
                        Email Notification Gateway
                      </dt>
                      <dd className="mt-1 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {health?.emailConfigured
                          ? 'Configured (SMTP / API)'
                          : 'In-app & SSE active (Email optional)'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#475569] dark:text-slate-400">
                        GIS Basemap Provider
                      </dt>
                      <dd className="mt-1 font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        {health?.mapProviderMode === 'maptiler_enhanced'
                          ? 'MapTiler Enhanced'
                          : 'Esri Street/Light/Dark/Satellite + OpenTopoMap'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#475569] dark:text-slate-400">
                        API Documentation
                      </dt>
                      <dd className="mt-1">
                        <a
                          href="/api/docs"
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline"
                        >
                          Open Swagger / OpenAPI Explorer →
                        </a>
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-[var(--ct-border)] pt-5">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Seed Demonstration Civic Dataset
                      </p>
                      <p className="text-xs text-[#475569] dark:text-slate-400">
                        Writes default municipal departments, categories, and 6 sample issues into
                        Firestore.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedDemo}
                      className="inline-flex items-center gap-2 rounded-lg bg-[var(--ct-brand)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                    >
                      <Database className="h-4 w-4" />
                      <span>{seeding ? 'Seeding Firestore...' : 'Seed Demonstration Data'}</span>
                    </button>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
