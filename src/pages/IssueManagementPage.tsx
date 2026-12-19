import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertOctagon,
  ClipboardCheck,
  Compass,
  ExternalLink,
  Lock,
  Loader2,
  MapPin,
  ShieldAlert,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import {
  DataSourceNotice,
  PriorityIndicator,
  StatusBadge,
} from '../components/StatusAndPriority';
import {
  EmptyState,
  FormField,
  Pagination,
  SearchFilterBar,
  TableSkeleton,
} from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { recommendDepartmentApi, uploadIssueImage } from '../services/apiClient';
import {
  addInternalNote,
  assignIssueToOfficer,
  authorityUpdateIssue,
  completeInspection,
  fetchDepartmentOfficers,
  fetchDepartments,
  fetchFieldCheckIns,
  fetchIssueAssignments,
  fetchIssueInspections,
  fetchIssueInternalNotes,
  fetchIssuesWithSource,
  fetchPlatformSettings,
  recordFieldCheckIn,
  scheduleInspection,
  triggerEscalation,
} from '../services/civicService';
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUS_PIPELINE,
} from '../utils/civicLogic';
import {
  canDepartmentHandleCategory,
  DEFAULT_PLATFORM_SETTINGS,
  getEffectiveSlaRemainingHours,
  isIssueOverdueWithSettings,
} from '../utils/authorityLogic';
import { formatIstDate } from '../utils/indiaFormat';
import { compressImageFile } from '../utils/mediaCapture';
import type {
  AuthorityMember,
  CivicIssue,
  Department,
  DepartmentRecommendationResponse,
  EscalationTriggerType,
  FieldCheckInRecord,
  InspectionRecord,
  InternalNoteRecord,
  IssueAssignmentRecord,
  IssuePriority,
  IssueStatus,
  PlatformSettings,
} from '../types/civic';

const PAGE_SIZE = 10;
type DrawerTab = 'status' | 'assignment' | 'inspections' | 'notes';
type QueueScope = 'my_assigned' | 'department' | 'unassigned' | 'all';

const INSPECTION_CHECKLIST_ITEMS = [
  'Site hazard and exact street boundary verified on location',
  'Utility / stormwater drainage conflict checked',
  'Temporary safety barricade or warning placed if needed',
  'Crew materials and equipment scope confirmed',
] as const;

export default function IssueManagementPage() {
  const { firebaseUser, profile, authorityMember } = useAuth();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);

  const actorDeptId =
    profile?.role === 'authority' ? profile.departmentId || authorityMember?.departmentId : undefined;
  const isFieldOfficer =
    profile?.role === 'authority' && authorityMember?.authorityLevel === 'officer';
  const isDeptHeadOrAdmin =
    profile?.role === 'admin' ||
    !authorityMember ||
    authorityMember.authorityLevel === 'department_head';

  const [queueScope, setQueueScope] = useState<QueueScope>(
    isFieldOfficer ? 'my_assigned' : profile?.role === 'authority' ? 'department' : 'all'
  );
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || 'all');
  const [priorityFilter, setPriorityFilter] = useState(() => searchParams.get('priority') || 'all');
  const [overdueOnly, setOverdueOnly] = useState(() => searchParams.get('overdue') === 'true');
  const [escalatedOnly, setEscalatedOnly] = useState(() => searchParams.get('escalated') === 'true');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<CivicIssue | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('status');
  const [saving, setSaving] = useState(false);
  const [deptRecommendation, setDeptRecommendation] =
    useState<DepartmentRecommendationResponse | null>(null);
  const [recommendingDept, setRecommendingDept] = useState(false);

  // Status & Priority form
  const [nextStatus, setNextStatus] = useState<IssueStatus>('Under Review');
  const [nextPriority, setNextPriority] = useState<IssuePriority>('Medium');
  const [priorityOverrideReason, setPriorityOverrideReason] = useState('');
  const [deptId, setDeptId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [resolutionDesc, setResolutionDesc] = useState('');
  const [beforeUrl, setBeforeUrl] = useState('');
  const [afterUrl, setAfterUrl] = useState('');
  const [uploadingSlot, setUploadingSlot] = useState<'before' | 'after' | 'inspection' | null>(null);

  // Assignment tab state
  const [officers, setOfficers] = useState<AuthorityMember[]>([]);
  const [officerUid, setOfficerUid] = useState('');
  const [inspectionDeadline, setInspectionDeadline] = useState('');
  const [assignmentNote, setAssignmentNote] = useState('');
  const [assignments, setAssignments] = useState<IssueAssignmentRecord[]>([]);

  // Inspection tab state
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [schedDate, setSchedDate] = useState('');
  const [inspFindings, setInspFindings] = useState('');
  const [inspLocationObs, setInspLocationObs] = useState('');
  const [inspNextAction, setInspNextAction] = useState('');
  const [inspEvidenceUrls, setInspEvidenceUrls] = useState<string[]>([]);
  const [inspChecklist, setInspChecklist] = useState<Record<string, boolean>>({});

  // Internal notes, check-ins & escalation state
  const [internalNotes, setInternalNotes] = useState<InternalNoteRecord[]>([]);
  const [fieldCheckIns, setFieldCheckIns] = useState<FieldCheckInRecord[]>([]);
  const [checkInNote, setCheckInNote] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [newInternalNote, setNewInternalNote] = useState('');
  const [noteType, setNoteType] = useState<InternalNoteRecord['noteType']>('general');
  const [escLevel, setEscLevel] = useState<1 | 2 | 3>(2);
  const [escReason, setEscReason] = useState('');
  const [escTrigger, setEscTrigger] = useState<EscalationTriggerType>('manual');

  const loadData = async () => {
    setLoading(true);
    const [res, depts, cfg] = await Promise.all([
      fetchIssuesWithSource(),
      fetchDepartments(),
      fetchPlatformSettings(),
    ]);
    setIssues(res.issues);
    setSource(res.source);
    setDepartments(depts);
    setSettings(cfg);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const stParam = searchParams.get('status');
    const prParam = searchParams.get('priority');
    const ovParam = searchParams.get('overdue');
    const escParam = searchParams.get('escalated');
    if (qParam !== null) {
      setSearch(qParam);
      setPage(1);
    }
    if (stParam !== null) {
      setStatusFilter(stParam || 'all');
      setPage(1);
    }
    if (prParam !== null) {
      setPriorityFilter(prParam || 'all');
      setPage(1);
    }
    if (ovParam !== null) {
      setOverdueOnly(ovParam === 'true');
      setPage(1);
    }
    if (escParam !== null) {
      setEscalatedOnly(escParam === 'true');
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    const requestedIssueId = searchParams.get('issueId');
    if (!requestedIssueId || loading || issues.length === 0) return;
    const match = issues.find((i) => i.id === requestedIssueId);
    if (match) {
      openPanel(match);
      const next = new URLSearchParams(searchParams);
      next.delete('issueId');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, loading, issues]);

  const loadSidePanelRecords = async (issue: CivicIssue, targetDeptId: string) => {
    const role = profile?.role ?? 'authority';
    const [deptOfficers, asgs, insps, notes, chks] = await Promise.all([
      targetDeptId ? fetchDepartmentOfficers(targetDeptId) : Promise.resolve([]),
      fetchIssueAssignments({ issueId: issue.id, actorRole: role, actorDepartmentId: actorDeptId }),
      fetchIssueInspections({ issueId: issue.id, actorRole: role, actorDepartmentId: actorDeptId }),
      fetchIssueInternalNotes({ issueId: issue.id, actorRole: role, actorDepartmentId: actorDeptId }),
      fetchFieldCheckIns({ issueId: issue.id, actorRole: role, actorDepartmentId: actorDeptId }),
    ]);
    setOfficers(deptOfficers);
    setAssignments(asgs);
    setInspections(insps);
    setInternalNotes(notes);
    setFieldCheckIns(chks);
    setOfficerUid(issue.assignedAuthorityId || deptOfficers[0]?.uid || '');
  };

  const openPanel = (issue: CivicIssue) => {
    const initialDept =
      issue.assignedDepartmentId ||
      actorDeptId ||
      departments.find((d) => canDepartmentHandleCategory(d, issue.categoryId).allowed)?.id ||
      departments[0]?.id ||
      '';
    setSelected(issue);
    setDrawerTab('status');
    setNextStatus(issue.status);
    setNextPriority(issue.priority);
    setPriorityOverrideReason('');
    setDeptId(initialDept);
    setDeptRecommendation(null);
    setRemarks(issue.officialRemarks || '');
    setResolutionDesc(issue.resolutionDescription || '');
    setBeforeUrl(issue.beforeImageUrl || issue.imageUrls?.[0] || '');
    setAfterUrl(issue.afterImageUrl || '');
    setInspectionDeadline(issue.inspectionDeadline ? issue.inspectionDeadline.slice(0, 16) : '');
    setAssignmentNote('');
    setInspFindings('');
    setInspLocationObs('');
    setInspNextAction('');
    setInspEvidenceUrls([]);
    setInspChecklist({});
    setNewInternalNote('');
    setEscReason('');
    void loadSidePanelRecords(issue, initialDept);
  };

  const handleRecommendDepartment = async () => {
    if (!selected) return;
    setRecommendingDept(true);
    try {
      const rec = await recommendDepartmentApi({
        issueId: selected.id,
        title: selected.title,
        description: selected.description,
        categoryName: selected.categoryName,
        areaWard: selected.areaWard,
      });
      setDeptRecommendation(rec);
    } catch (err) {
      pushToast({
        title: 'Department recommendation unavailable',
        message: err instanceof Error ? err.message : 'Unable to recommend department.',
        variant: 'error',
      });
    } finally {
      setRecommendingDept(false);
    }
  };

  const handleDeptChangeInModal = async (newDeptId: string) => {
    setDeptId(newDeptId);
    if (newDeptId) {
      const deptOfficers = await fetchDepartmentOfficers(newDeptId);
      setOfficers(deptOfficers);
      setOfficerUid(deptOfficers[0]?.uid || '');
    } else {
      setOfficers([]);
      setOfficerUid('');
    }
  };

  const handleEvidenceUpload = async (
    slot: 'before' | 'after' | 'inspection',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const compressed = await compressImageFile(file);
      const uploaded = await uploadIssueImage(compressed.file);
      if (slot === 'before') setBeforeUrl(uploaded.url);
      else if (slot === 'after') setAfterUrl(uploaded.url);
      else setInspEvidenceUrls((prev) => [...prev, uploaded.url].slice(0, 5));
      pushToast({ title: 'Evidence image compressed & uploaded', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Evidence upload failed',
        message: err instanceof Error ? err.message : 'Invalid image.',
        variant: 'error',
      });
    } finally {
      setUploadingSlot(null);
      e.target.value = '';
    }
  };

  const guardDemoWrite = () => {
    if (source === 'demonstration' && selected?.id.startsWith('demo-')) {
      pushToast({
        title: 'Seed Firestore first',
        message: 'Demonstration records are read-only until seeded into Firestore via Admin.',
        variant: 'info',
      });
      return true;
    }
    return false;
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !firebaseUser || !profile || guardDemoWrite()) return;

    setSaving(true);
    try {
      const deptObj = departments.find((d) => d.id === deptId);
      await authorityUpdateIssue({
        issue: selected,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
        actorRole: profile.role,
        nextStatus,
        priority: nextPriority,
        priorityOverrideReason:
          nextPriority !== selected.priority ? priorityOverrideReason : undefined,
        departmentId: deptId || undefined,
        departmentName: deptObj?.departmentName,
        officialRemarks: remarks,
        beforeImageUrl: beforeUrl || undefined,
        afterImageUrl: afterUrl || undefined,
        resolutionDescription: resolutionDesc || undefined,
      });
      pushToast({
        title: `${selected.complaintNumber} updated`,
        message: `Status is now ${nextStatus}.`,
        variant: 'success',
      });
      setSelected(null);
      await loadData();
    } catch (err) {
      pushToast({
        title: 'Update rejected',
        message: err instanceof Error ? err.message : 'Ensure authority permissions are valid.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickOfficerTransition = async (targetStatus: 'Under Review' | 'In Progress', defaultRemark: string) => {
    if (!selected || !firebaseUser || !profile || guardDemoWrite()) return;
    setSaving(true);
    try {
      const deptObj = departments.find((d) => d.id === (deptId || actorDeptId));
      await authorityUpdateIssue({
        issue: selected,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
        actorRole: profile.role,
        nextStatus: targetStatus,
        priority: selected.priority,
        departmentId: deptObj?.id || selected.assignedDepartmentId || actorDeptId,
        departmentName: deptObj?.departmentName || selected.assignedDepartmentName,
        officialRemarks: remarks.trim() || defaultRemark,
      });
      pushToast({
        title: `${selected.complaintNumber} moved to ${targetStatus}`,
        variant: 'success',
      });
      setNextStatus(targetStatus);
      await loadData();
      setSelected((prev) => (prev ? { ...prev, status: targetStatus } : null));
    } catch (err) {
      pushToast({
        title: 'Quick transition blocked',
        message: err instanceof Error ? err.message : 'Permission check failed.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleFieldCheckIn = async (captureGps: boolean) => {
    if (!selected || !firebaseUser || !profile || guardDemoWrite()) return;
    const effectiveDept = selected.assignedDepartmentId || deptId || actorDeptId;
    if (!effectiveDept) {
      pushToast({ title: 'Assign or select a department first', variant: 'error' });
      return;
    }
    setCheckingIn(true);
    let lat: number | undefined;
    let lng: number | undefined;
    if (captureGps && typeof navigator !== 'undefined' && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 7000,
          })
        );
        lat = Number(pos.coords.latitude.toFixed(6));
        lng = Number(pos.coords.longitude.toFixed(6));
      } catch {
        // Proceed with manual check-in if GPS is unavailable/denied
      }
    }
    try {
      await recordFieldCheckIn({
        issue: selected,
        departmentId: effectiveDept,
        officerUid: firebaseUser.uid,
        officerName: profile.fullName,
        checkInNote: checkInNote.trim() || undefined,
        latitude: lat,
        longitude: lng,
      });
      pushToast({
        title: lat ? 'On-site GPS check-in logged' : 'Manual on-site check-in logged',
        variant: 'success',
      });
      setCheckInNote('');
      await loadSidePanelRecords(selected, effectiveDept);
    } catch (err) {
      pushToast({
        title: 'Check-in failed',
        message: err instanceof Error ? err.message : 'Unable to record check-in.',
        variant: 'error',
      });
    } finally {
      setCheckingIn(false);
    }
  };

  const handleAssignOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !firebaseUser || !profile || guardDemoWrite()) return;
    const targetDept = departments.find((d) => d.id === deptId);
    const targetOfficer = officers.find((o) => o.uid === officerUid);
    if (!targetDept || !targetOfficer) {
      pushToast({
        title: 'Select department and active officer',
        message: 'An officer belonging to the selected department must be chosen.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      await assignIssueToOfficer({
        issue: selected,
        department: targetDept,
        officer: targetOfficer,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
        actorRole: profile.role,
        inspectionDeadline: inspectionDeadline ? new Date(inspectionDeadline).toISOString() : undefined,
        assignmentNote,
        settings,
      });
      pushToast({
        title: `Assigned to ${targetOfficer.officerName || targetOfficer.title}`,
        variant: 'success',
      });
      await loadData();
      await loadSidePanelRecords(selected, targetDept.id);
    } catch (err) {
      pushToast({
        title: 'Assignment blocked',
        message: err instanceof Error ? err.message : 'Assignment failed validation.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleScheduleInspection = async () => {
    if (!selected || !firebaseUser || !profile || guardDemoWrite()) return;
    const effectiveDept = selected.assignedDepartmentId || deptId || actorDeptId;
    if (!effectiveDept || !schedDate) {
      pushToast({ title: 'Select inspection date & department', variant: 'error' });
      return;
    }
    setSaving(true);
    try {
      await scheduleInspection({
        issue: selected,
        departmentId: effectiveDept,
        officerId: officerUid || firebaseUser.uid,
        officerName:
          officers.find((o) => o.uid === officerUid)?.officerName || profile.fullName,
        scheduledAt: new Date(schedDate).toISOString(),
        locationObservations: inspLocationObs,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({ title: 'Field inspection scheduled', variant: 'success' });
      setSchedDate('');
      await loadSidePanelRecords(selected, effectiveDept);
    } catch (err) {
      pushToast({
        title: 'Scheduling failed',
        message: err instanceof Error ? err.message : 'Unable to schedule inspection.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !firebaseUser || !profile || guardDemoWrite()) return;
    const effectiveDept = selected.assignedDepartmentId || deptId || actorDeptId;
    if (!effectiveDept) return;

    const checkedSummary = INSPECTION_CHECKLIST_ITEMS.filter((item) => inspChecklist[item]);
    const combinedFindings =
      checkedSummary.length > 0
        ? `[Verified Site Checks: ${checkedSummary.join('; ')}]\n${inspFindings.trim()}`
        : inspFindings.trim();

    const pendingInsp = inspections.find((i) => i.status === 'scheduled');
    setSaving(true);
    try {
      await completeInspection({
        issue: selected,
        inspection: pendingInsp,
        departmentId: effectiveDept,
        officerId: firebaseUser.uid,
        officerName: profile.fullName,
        findings: combinedFindings,
        locationObservations: inspLocationObs,
        recommendedNextAction: inspNextAction,
        evidenceUrls: inspEvidenceUrls,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({
        title: 'Inspection findings recorded',
        message: 'Complaint remains open until an official resolution with repair evidence is submitted.',
        variant: 'success',
      });
      setInspFindings('');
      setInspNextAction('');
      setInspEvidenceUrls([]);
      setInspChecklist({});
      await loadSidePanelRecords(selected, effectiveDept);
    } catch (err) {
      pushToast({
        title: 'Inspection submission rejected',
        message: err instanceof Error ? err.message : 'Verify findings length and department scope.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddInternalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !firebaseUser || !profile || guardDemoWrite()) return;
    const effectiveDept = selected.assignedDepartmentId || deptId || actorDeptId;
    if (!effectiveDept) return;

    setSaving(true);
    try {
      await addInternalNote({
        issue: selected,
        departmentId: effectiveDept,
        authorUid: firebaseUser.uid,
        authorName: profile.fullName,
        authorRole: profile.role === 'admin' ? 'admin' : 'authority',
        note: newInternalNote,
        noteType,
      });
      pushToast({ title: 'Internal note added (private to department)', variant: 'success' });
      setNewInternalNote('');
      await loadSidePanelRecords(selected, effectiveDept);
    } catch (err) {
      pushToast({
        title: 'Note failed',
        message: err instanceof Error ? err.message : 'Unable to save note.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEscalate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !firebaseUser || !profile || guardDemoWrite()) return;
    const effectiveDept = selected.assignedDepartmentId || deptId || actorDeptId;
    if (!effectiveDept) return;
    const deptObj = departments.find((d) => d.id === effectiveDept);

    setSaving(true);
    try {
      await triggerEscalation({
        issue: selected,
        departmentId: effectiveDept,
        level: escLevel,
        reason: escReason,
        triggerType: escTrigger,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
        actorRole: profile.role,
        notifyHeadUid: deptObj?.headOfficerId,
      });
      pushToast({ title: `Escalated ${selected.complaintNumber} (Level ${escLevel})`, variant: 'success' });
      setEscReason('');
      await loadData();
    } catch (err) {
      pushToast({
        title: 'Escalation failed',
        message: err instanceof Error ? err.message : 'Unable to escalate complaint.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    return issues.filter((item) => {
      if (profile?.role === 'authority' && actorDeptId) {
        if (queueScope === 'my_assigned') {
          if (item.assignedAuthorityId !== firebaseUser?.uid) return false;
        } else if (queueScope === 'department' && item.assignedDepartmentId !== actorDeptId) {
          return false;
        } else if (queueScope === 'unassigned' && Boolean(item.assignedDepartmentId)) {
          return false;
        } else if (
          queueScope === 'all' &&
          item.assignedDepartmentId &&
          item.assignedDepartmentId !== actorDeptId
        ) {
          return false;
        }
      } else {
        if (queueScope === 'my_assigned' && item.assignedAuthorityId !== firebaseUser?.uid) {
          return false;
        }
        if (queueScope === 'unassigned' && Boolean(item.assignedDepartmentId)) {
          return false;
        }
      }

      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && item.priority !== priorityFilter) return false;
      if (overdueOnly && !isIssueOverdueWithSettings(item, settings)) return false;
      if (escalatedOnly && !item.escalated) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.complaintNumber.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.areaWard.toLowerCase().includes(q) ||
          (item.assignedOfficerName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    issues,
    profile?.role,
    actorDeptId,
    firebaseUser?.uid,
    queueScope,
    search,
    statusFilter,
    priorityFilter,
    overdueOnly,
    escalatedOnly,
    settings,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DashboardLayout
      title="Issue Dispatch & Resolution Workspace"
      breadcrumb="CivicTrack / Authority / Issue Management"
    >
      <div className="space-y-5">
        <DataSourceNotice source={source} compact />

        {/* Queue Isolation Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-1">
            {profile?.role === 'authority' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setQueueScope('my_assigned');
                    setPage(1);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    queueScope === 'my_assigned'
                      ? 'bg-[var(--ct-brand)] text-white'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  My Assigned Tasks
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQueueScope('department');
                    setPage(1);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    queueScope === 'department'
                      ? 'bg-[var(--ct-brand)] text-white'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  My Department Queue
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQueueScope('unassigned');
                    setPage(1);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    queueScope === 'unassigned'
                      ? 'bg-[var(--ct-brand)] text-white'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Unassigned Intake
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setQueueScope('all');
                    setPage(1);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    queueScope === 'all'
                      ? 'bg-[var(--ct-brand)] text-white'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  All Complaints (Admin Oversight)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQueueScope('unassigned');
                    setPage(1);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    queueScope === 'unassigned'
                      ? 'bg-[var(--ct-brand)] text-white'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Unassigned Intake
                </button>
              </>
            )}
          </div>

          <SearchFilterBar
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
          >
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
            >
              <option value="all">All Statuses</option>
              {ISSUE_STATUS_PIPELINE.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
            >
              <option value="all">All Priorities</option>
              {ISSUE_PRIORITIES.map((pr) => (
                <option key={pr} value={pr}>
                  {pr}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setOverdueOnly((p) => !p);
                setPage(1);
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                overdueOnly
                  ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/40 text-[#DC2626] dark:text-red-400'
                  : 'border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] text-[#475569] dark:text-slate-300'
              }`}
            >
              Overdue SLA Only
            </button>

            <button
              type="button"
              onClick={() => {
                setEscalatedOnly((p) => !p);
                setPage(1);
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                escalatedOnly
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] text-[#475569] dark:text-slate-300'
              }`}
            >
              Escalated Only
            </button>
          </SearchFilterBar>
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : paged.length === 0 ? (
          <EmptyState
            title="No complaints in this scoped queue"
            description="Switch between My Assigned Tasks, My Department Queue, and Unassigned Intake, or adjust status filters."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-xs font-medium text-[#475569] dark:text-slate-400">
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Complaint &amp; Ward</th>
                    <th className="px-4 py-3">Department / Officer</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Workspace</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                  {paged.map((item) => {
                    const sla = getEffectiveSlaRemainingHours(item, settings);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]/60">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          <Link to={`/issues/${item.id}`} className="hover:underline">
                            {item.complaintNumber}
                          </Link>
                          {item.escalated && (
                            <span className="mt-1 block text-[10px] font-semibold text-[#DC2626] dark:text-red-400">
                              Escalated L{item.escalationLevel ?? 1}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                            {item.title}
                          </p>
                          <p className="text-xs text-[#475569] dark:text-slate-400">
                            {item.categoryName} · {item.areaWard}
                            {item.pinCode ? ` · PIN ${item.pinCode}` : ''}
                            {sla.overdue ? (
                              <span className="ml-2 font-semibold text-[#DC2626] dark:text-red-400">
                                · SLA Overdue ({Math.abs(sla.remainingHours)}h)
                              </span>
                            ) : (
                              item.status !== 'Resolved' &&
                              item.status !== 'Verified' && (
                                <span className="ml-2 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                                  · {sla.remainingHours}h SLA left
                                </span>
                              )
                            )}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569] dark:text-slate-400">
                          <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                            {item.assignedDepartmentName || 'Unassigned'}
                          </p>
                          {item.assignedOfficerName && (
                            <p className="text-[11px] text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                              Officer: {item.assignedOfficerName}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <PriorityIndicator priority={item.priority} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openPanel(item)}
                            className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:hover:bg-[var(--color-hover-background)]"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          </div>
        )}
      </div>

      {/* Multi-Tab Authority Complaint Management Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${selected.complaintNumber}`}
        >
          <div className="h-full w-full max-w-2xl overflow-y-auto border-l border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[var(--ct-border)] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#475569] dark:text-slate-400">
                    {selected.complaintNumber}
                  </span>
                  <StatusBadge status={selected.status} />
                  {selected.escalated && (
                    <span className="rounded bg-red-50 dark:bg-red-950/40 px-2 py-0.5 text-[11px] font-semibold text-[#DC2626] dark:text-red-400">
                      Escalated L{selected.escalationLevel ?? 1}
                    </span>
                  )}
                </div>
                <h2 className="mt-1 font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {selected.title}
                </h2>
                <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                  {selected.locationAddress} · {selected.areaWard}
                  {selected.pinCode ? ` · PIN ${selected.pinCode}` : ''} · Reopened{' '}
                  {selected.reopenCount ?? 0}x
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${selected.latitude},${selected.longitude}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:hover:bg-[var(--color-hover-background)]"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Navigate in Google Maps</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  {selected.status === 'Submitted' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handleQuickOfficerTransition(
                          'Under Review',
                          'Complaint accepted for municipal department review.'
                        )
                      }
                      className="rounded-md border border-[var(--color-selection-border)] dark:border-[var(--color-selection-border)] bg-[var(--color-selection-background)] dark:bg-[var(--color-selection-background)] px-2.5 py-1 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--color-selection-text)] hover:bg-emerald-100 dark:hover:bg-emerald-950"
                    >
                      Accept Review
                    </button>
                  )}
                  {(selected.status === 'Assigned' ||
                    selected.status === 'Under Review' ||
                    selected.status === 'Reopened') && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handleQuickOfficerTransition(
                          'In Progress',
                          'Field team dispatched and repair work initiated on site.'
                        )
                      }
                      className="rounded-md bg-[var(--ct-brand)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                    >
                      Start Field Work
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close issue management panel"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Side-by-side AI Recommendation vs Official Priority */}
            {(selected.aiRecommendedPriority ||
              selected.aiSummary ||
              selected.aiExplainabilitySummary) && (
              <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    AI Advisory Proposal
                  </p>
                  <p className="mt-1 text-[#475569] dark:text-slate-400">
                    Suggested Priority:{' '}
                    <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                      {selected.aiRecommendedPriority || 'Unscored'}
                    </strong>
                  </p>
                  <p className="mt-0.5 text-[#475569] dark:text-slate-400">
                    Suggested Category: {selected.aiRecommendedCategory || selected.categoryName}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                    Official Human Decision
                  </p>
                  <p className="mt-1 text-[#475569] dark:text-slate-400">
                    Official Priority:{' '}
                    <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                      {selected.priority}
                    </strong>
                  </p>
                  <p className="mt-0.5 text-[#475569] dark:text-slate-400">
                    Assigned Officer: {selected.assignedOfficerName || 'Pending assignment'}
                  </p>
                </div>
              </div>
            )}

            {/* Drawer Workspace Tabs */}
            <div className="mt-4 flex flex-wrap gap-1 border-b border-slate-200 dark:border-[var(--ct-border)] pb-2">
              {[
                { id: 'status' as const, label: 'Status & Resolution' },
                { id: 'assignment' as const, label: 'Officer Assignment' },
                { id: 'inspections' as const, label: `Field Inspections (${inspections.length})` },
                {
                  id: 'notes' as const,
                  label: `Internal Notes (${internalNotes.length}) & Escalate`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDrawerTab(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    drawerTab === t.id
                      ? 'bg-[var(--ct-brand)] text-white'
                      : 'text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[var(--ct-surface-subtle)] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab 1: Status, Priority Override & Resolution */}
            {drawerTab === 'status' && (
              <form onSubmit={handleSaveUpdate} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Workflow Status" htmlFor="mgmt-status">
                    <select
                      id="mgmt-status"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as IssueStatus)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                    >
                      {['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved'].map(
                        (s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        )
                      )}
                    </select>
                  </FormField>

                  <FormField label="Official Priority" htmlFor="mgmt-priority">
                    <select
                      id="mgmt-priority"
                      value={nextPriority}
                      onChange={(e) => setNextPriority(e.target.value as IssuePriority)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                    >
                      {ISSUE_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>

                {nextPriority !== selected.priority && (
                  <FormField
                    label="Priority Override Justification (Required for Audit)"
                    htmlFor="mgmt-priority-reason"
                    required
                  >
                    <input
                      id="mgmt-priority-reason"
                      value={priorityOverrideReason}
                      onChange={(e) => setPriorityOverrideReason(e.target.value)}
                      required
                      placeholder="Explain why official priority differs from prior/AI level..."
                      className="w-full rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                    />
                  </FormField>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="mgmt-dept"
                      className="block text-xs font-medium text-[#0F172A] dark:text-slate-200"
                    >
                      Assigned Department
                    </label>
                    {!(profile?.role === 'authority' && Boolean(selected.assignedDepartmentId)) && (
                      <button
                        type="button"
                        disabled={recommendingDept}
                        onClick={handleRecommendDepartment}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{recommendingDept ? 'Checking...' : 'Suggest Department'}</span>
                      </button>
                    )}
                  </div>
                  <select
                    id="mgmt-dept"
                    value={deptId}
                    onChange={(e) => handleDeptChangeInModal(e.target.value)}
                    disabled={profile?.role === 'authority' && Boolean(selected.assignedDepartmentId)}
                    className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] disabled:bg-slate-100 dark:disabled:bg-[#0B1110]"
                  >
                    <option value="">Select Department</option>
                    {departments
                      .filter((d) => d.isActive !== false)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.departmentName}
                        </option>
                      ))}
                  </select>
                  {deptRecommendation && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-selection-border)] dark:border-[var(--ct-border)] bg-[var(--color-selection-background)]/50 dark:bg-emerald-950/30 px-3 py-2 text-xs">
                      <div className="text-[#0F172A] dark:text-[#F1F5F9]">
                        <span className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                          Suggested: {deptRecommendation.recommendedDepartmentName}
                        </span>
                        <span className="block text-[11px] text-[#475569] dark:text-slate-400">
                          {deptRecommendation.rationale}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void handleDeptChangeInModal(deptRecommendation.recommendedDepartmentId);
                        }}
                        className="rounded-md bg-[var(--ct-brand)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                      >
                        Apply
                      </button>
                    </div>
                  )}
                </div>

                <FormField
                  label="Official Public Remarks (Visible to Citizens)"
                  htmlFor="mgmt-remarks"
                  required
                >
                  <textarea
                    id="mgmt-remarks"
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    required
                    placeholder="Enter public status update or crew dispatch details..."
                    className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </FormField>

                {nextStatus === 'Resolved' && (
                  <div className="space-y-4 rounded-xl border border-[var(--color-selection-border)] dark:border-[var(--ct-border)] bg-[var(--color-selection-background)]/40 dark:bg-emerald-950/20 p-4">
                    <h3 className="text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                      Resolution Evidence (Required for Citizen Verification)
                    </h3>
                    <FormField label="Resolution Summary" htmlFor="mgmt-res-desc" required>
                      <textarea
                        id="mgmt-res-desc"
                        rows={2}
                        value={resolutionDesc}
                        onChange={(e) => setResolutionDesc(e.target.value)}
                        required
                        placeholder="Describe repair work completed and site verification..."
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="mb-1 text-xs font-medium text-[#475569] dark:text-slate-400">
                          Before Photo
                        </p>
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:border-[var(--color-selection-border)] dark:hover:border-[var(--color-selection-border)]">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploadingSlot === 'before' ? 'Uploading...' : 'Upload Before'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => handleEvidenceUpload('before', e)}
                            className="sr-only"
                          />
                        </label>
                        {beforeUrl && (
                          <img
                            src={beforeUrl}
                            alt="Before preview"
                            className="mt-2 h-20 w-full rounded object-cover"
                          />
                        )}
                      </div>

                      <div>
                        <p className="mb-1 text-xs font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                          After Photo (Required)
                        </p>
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--color-selection-border)] dark:border-[var(--color-selection-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:border-[var(--color-selection-border)]">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploadingSlot === 'after' ? 'Uploading...' : 'Upload After'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => handleEvidenceUpload('after', e)}
                            className="sr-only"
                          />
                        </label>
                        {afterUrl && (
                          <img
                            src={afterUrl}
                            alt="After preview"
                            className="mt-2 h-20 w-full rounded object-cover"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-slate-200 dark:border-[var(--ct-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-4 py-2 text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{saving ? 'Saving...' : 'Save Official Update'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Tab 2: Officer Assignment Workflow */}
            {drawerTab === 'assignment' && (
              <div className="mt-5 space-y-5">
                {!isDeptHeadOrAdmin ? (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-300">
                    <p className="font-semibold">Department Head Authorization Required</p>
                    <p className="mt-1">
                      Only Department Heads or Administrators may assign or reassign complaints to
                      field officers.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleAssignOfficer} className="space-y-4">
                    <FormField label="Target Department" htmlFor="asg-dept" required>
                      <select
                        id="asg-dept"
                        value={deptId}
                        onChange={(e) => handleDeptChangeInModal(e.target.value)}
                        disabled={profile?.role === 'authority' && Boolean(actorDeptId)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] disabled:bg-slate-100 dark:disabled:bg-[#0B1110]"
                      >
                        <option value="">Select Department</option>
                        {departments
                          .filter((d) => canDepartmentHandleCategory(d, selected.categoryId).allowed)
                          .map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.departmentName}
                            </option>
                          ))}
                      </select>
                    </FormField>

                    <FormField label="Assign Field Officer" htmlFor="asg-officer" required>
                      <select
                        id="asg-officer"
                        value={officerUid}
                        onChange={(e) => setOfficerUid(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      >
                        <option value="">Select active department officer</option>
                        {officers.map((off) => (
                          <option key={off.uid} value={off.uid}>
                            {off.officerName || off.title} ({off.authorityLevel})
                          </option>
                        ))}
                      </select>
                      {officers.length === 0 && (
                        <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                          No active officers registered in this department yet. Assign officers in
                          Admin Governance.
                        </p>
                      )}
                    </FormField>

                    <FormField label="Inspection Deadline" htmlFor="asg-deadline">
                      <input
                        id="asg-deadline"
                        type="datetime-local"
                        value={inspectionDeadline}
                        onChange={(e) => setInspectionDeadline(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>

                    <FormField
                      label="Internal Handoff Note (Private from Citizens)"
                      htmlFor="asg-note"
                    >
                      <textarea
                        id="asg-note"
                        rows={2}
                        value={assignmentNote}
                        onChange={(e) => setAssignmentNote(e.target.value)}
                        placeholder="Equipment notes, safety hazards, or supervisor guidance..."
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>

                    <button
                      type="submit"
                      disabled={saving || officers.length === 0}
                      className="inline-flex items-center gap-2 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                    >
                      <UserCheck className="h-4 w-4" />
                      <span>{saving ? 'Assigning...' : 'Assign Officer & Notify'}</span>
                    </button>
                  </form>
                )}

                <div className="border-t border-slate-200 dark:border-[var(--ct-border)] pt-4">
                  <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Department Assignment History
                  </h3>
                  <div className="mt-3 space-y-2">
                    {assignments.length === 0 ? (
                      <p className="text-xs text-[#475569] dark:text-slate-400">
                        No assignment history logged yet.
                      </p>
                    ) : (
                      assignments.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-3 text-xs"
                        >
                          <div className="flex justify-between">
                            <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {a.assignedOfficerName}
                            </span>
                            <span className="text-[#475569] dark:text-slate-400">
                              {formatIstDate(a.assignedAt, true)}
                            </span>
                          </div>
                          <p className="mt-1 text-[#475569] dark:text-slate-400">
                            Assigned by {a.assignedByName} · {a.departmentName}
                          </p>
                          {a.assignmentNote && (
                            <p className="mt-1 text-[#0F172A] dark:text-slate-200">
                              {a.assignmentNote}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Field Inspections */}
            {drawerTab === 'inspections' && (
              <div className="mt-5 space-y-5">
                <div className="rounded-xl border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-3.5 text-xs text-[#475569] dark:text-slate-400">
                  <strong className="text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">Workflow Rule:</strong>{' '}
                  Field inspections record site verification and technical evidence only. Submitting
                  an inspection does <strong>not</strong> automatically mark a complaint Resolved.
                </div>

                {/* Manual On-Site Field Officer Check-In */}
                <div className="rounded-xl border border-[var(--color-selection-border)] dark:border-[var(--ct-border)] bg-[var(--color-selection-background)]/30 dark:bg-emerald-950/20 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                      <MapPin className="h-4 w-4" />
                      <span>On-Site Field Officer Check-In ({fieldCheckIns.length})</span>
                    </div>
                    <span className="text-[10px] text-[#475569] dark:text-slate-400">
                      Manual trigger only · no background GPS tracking
                    </span>
                  </div>
                  <input
                    type="text"
                    value={checkInNote}
                    onChange={(e) => setCheckInNote(e.target.value)}
                    placeholder="Optional arrival note (e.g. Verified drainage block at Ward 151)..."
                    className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={checkingIn}
                      onClick={() => handleFieldCheckIn(true)}
                      className="rounded-lg bg-[var(--ct-brand)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                    >
                      {checkingIn ? 'Recording...' : 'Check In with GPS'}
                    </button>
                    <button
                      type="button"
                      disabled={checkingIn}
                      onClick={() => handleFieldCheckIn(false)}
                      className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[var(--color-hover-background)] disabled:opacity-50"
                    >
                      Manual Check-In (No GPS)
                    </button>
                  </div>
                  {fieldCheckIns.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-emerald-100 dark:border-[var(--color-selection-border)]/50">
                      {fieldCheckIns.slice(0, 3).map((chk) => (
                        <div key={chk.id} className="text-[11px] text-[#475569] dark:text-slate-400">
                          <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                            {chk.officerName}
                          </strong>{' '}
                          · {formatIstDate(chk.createdAt, true)}
                          {typeof chk.latitude === 'number' && typeof chk.longitude === 'number'
                            ? ` · GPS ${chk.latitude}, ${chk.longitude}`
                            : ''}
                          {chk.checkInNote ? ` — ${chk.checkInNote}` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[var(--ct-border)] p-4 space-y-3">
                  <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Schedule Field Inspection
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="datetime-local"
                      aria-label="Scheduled inspection date"
                      value={schedDate}
                      onChange={(e) => setSchedDate(e.target.value)}
                      className="rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                    />
                    <button
                      type="button"
                      disabled={saving || !schedDate}
                      onClick={handleScheduleInspection}
                      className="rounded-lg border border-[var(--color-selection-border)] dark:border-[var(--color-selection-border)] px-3 py-2 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:hover:bg-emerald-950/40 disabled:opacity-50"
                    >
                      Schedule Site Visit
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={handleCompleteInspection}
                  className="space-y-3.5 rounded-xl border border-slate-200 dark:border-[var(--ct-border)] p-4"
                >
                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                    <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Record Inspection Findings
                    </h3>
                  </div>

                  {/* Structured On-Site Inspection Checklist */}
                  <div className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-3 space-y-2">
                    <p className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200">
                      On-Site Verification Checklist
                    </p>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {INSPECTION_CHECKLIST_ITEMS.map((item) => (
                        <label
                          key={item}
                          className="flex items-start gap-2 text-[11px] text-[#475569] dark:text-slate-300 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(inspChecklist[item])}
                            onChange={(e) =>
                              setInspChecklist((prev) => ({
                                ...prev,
                                [item]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 rounded border-slate-300 text-[var(--ct-accent)] focus:ring-[var(--color-focus-ring)]"
                          />
                          <span>{item}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <FormField label="Site Findings" htmlFor="insp-findings" required>
                    <textarea
                      id="insp-findings"
                      rows={3}
                      required
                      value={inspFindings}
                      onChange={(e) => setInspFindings(e.target.value)}
                      placeholder="Measured damage dimensions, structural observations, utility conflicts..."
                      className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                    />
                  </FormField>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Location Observations" htmlFor="insp-loc">
                      <input
                        id="insp-loc"
                        value={inspLocationObs}
                        onChange={(e) => setInspLocationObs(e.target.value)}
                        placeholder="Traffic/access notes"
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                    <FormField label="Recommended Next Action" htmlFor="insp-next">
                      <input
                        id="insp-next"
                        value={inspNextAction}
                        onChange={(e) => setInspNextAction(e.target.value)}
                        placeholder="Dispatch asphalt crew / parts order"
                        className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                      />
                    </FormField>
                  </div>
                  <div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-[var(--ct-border)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:border-[var(--color-selection-border)] dark:hover:border-[var(--color-selection-border)]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {uploadingSlot === 'inspection' ? 'Uploading...' : 'Attach Inspection Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleEvidenceUpload('inspection', e)}
                        className="sr-only"
                      />
                    </label>
                    {inspEvidenceUrls.length > 0 && (
                      <div className="mt-2 flex gap-2">
                        {inspEvidenceUrls.map((u) => (
                          <img
                            key={u}
                            src={u}
                            alt="Inspection evidence"
                            className="h-14 w-14 rounded object-cover"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                  >
                    Save Inspection Findings
                  </button>
                </form>

                <div className="space-y-2 border-t border-slate-200 dark:border-[var(--ct-border)] pt-4">
                  <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Logged Inspections
                  </h3>
                  {inspections.length === 0 ? (
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      No field inspections logged for this complaint.
                    </p>
                  ) : (
                    inspections.map((insp) => (
                      <div
                        key={insp.id}
                        className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-3 text-xs"
                      >
                        <div className="flex justify-between font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          <span>
                            {insp.officerName} ·{' '}
                            <span className="capitalize text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                              {insp.status}
                            </span>
                          </span>
                          <span className="text-[#475569] dark:text-slate-400">
                            {formatIstDate(insp.scheduledAt, true)}
                          </span>
                        </div>
                        {insp.findings && (
                          <p className="mt-1 text-[#0F172A] dark:text-slate-200">{insp.findings}</p>
                        )}
                        {insp.recommendedNextAction && (
                          <p className="mt-1 text-[#475569] dark:text-slate-400">
                            Next: {insp.recommendedNextAction}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Tab 4: Private Internal Notes & Escalation */}
            {drawerTab === 'notes' && (
              <div className="mt-5 space-y-6">
                <div className="flex items-center gap-2 rounded-xl border border-slate-300 dark:border-[var(--ct-border)] bg-slate-50 dark:bg-[var(--ct-surface-subtle)] px-3.5 py-2.5 text-xs text-[#0F172A] dark:text-slate-200">
                  <Lock className="h-4 w-4 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <span>
                    <strong>Internal Only — Hidden from Citizens:</strong> Operational notes below are
                    enforced by Firestore rules to be readable only by your department staff and admins.
                  </span>
                </div>

                <form onSubmit={handleAddInternalNote} className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="int-note"
                      className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                    >
                      Add Private Department Note
                    </label>
                    <select
                      aria-label="Note category"
                      value={noteType}
                      onChange={(e) =>
                        setNoteType(e.target.value as InternalNoteRecord['noteType'])
                      }
                      className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-2.5 py-1 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                    >
                      <option value="general">General Coordination</option>
                      <option value="assignment">Assignment Handoff</option>
                      <option value="inspection">Inspection Follow-up</option>
                      <option value="escalation">Escalation Context</option>
                    </select>
                  </div>
                  <textarea
                    id="int-note"
                    rows={2}
                    required
                    value={newInternalNote}
                    onChange={(e) => setNewInternalNote(e.target.value)}
                    placeholder="Internal crew coordination, contractor vendor ID, or risk observations..."
                    className="w-full rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                  >
                    Post Internal Note
                  </button>
                </form>

                <div className="space-y-2 border-t border-slate-200 dark:border-[var(--ct-border)] pt-4">
                  <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Department Internal Log
                  </h3>
                  {internalNotes.length === 0 ? (
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      No private notes recorded yet.
                    </p>
                  ) : (
                    internalNotes.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-3 text-xs"
                      >
                        <div className="flex justify-between">
                          <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {n.authorName} ·{' '}
                            <span className="capitalize text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                              {n.noteType}
                            </span>
                          </span>
                          <span className="text-[#475569] dark:text-slate-400">
                            {formatIstDate(n.createdAt, true)}
                          </span>
                        </div>
                        <p className="mt-1 text-[#0F172A] dark:text-slate-200">{n.note}</p>
                      </div>
                    ))
                  )}
                </div>

                {/* Escalation Trigger Form */}
                <form
                  onSubmit={handleEscalate}
                  className="space-y-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/40 dark:bg-red-950/20 p-4"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#DC2626] dark:text-red-400">
                    <AlertOctagon className="h-4 w-4" />
                    <span>Escalate Complaint to Department Head / Admin</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Escalation level"
                      value={escLevel}
                      onChange={(e) => setEscLevel(Number(e.target.value) as 1 | 2 | 3)}
                      className="rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                    >
                      <option value={1}>Level 1 — Operational Delay</option>
                      <option value={2}>Level 2 — SLA / Safety Risk</option>
                      <option value={3}>Level 3 — Critical / Repeat Reopen</option>
                    </select>
                    <select
                      aria-label="Escalation trigger"
                      value={escTrigger}
                      onChange={(e) => setEscTrigger(e.target.value as EscalationTriggerType)}
                      className="rounded-lg border border-slate-300 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                    >
                      <option value="manual">Manual Escalation</option>
                      <option value="sla_overdue">SLA Deadline Breached</option>
                      <option value="critical_unreviewed">Critical Unreviewed</option>
                      <option value="repeated_reopen">Repeated Reopening</option>
                      <option value="prolonged_inactivity">Prolonged Inactivity</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={escReason}
                    onChange={(e) => setEscReason(e.target.value)}
                    placeholder="Document reason requiring supervisory escalation..."
                    className="w-full rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                  <button
                    type="submit"
                    disabled={
                      saving || selected.status === 'Resolved' || selected.status === 'Verified'
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Trigger Escalation</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
