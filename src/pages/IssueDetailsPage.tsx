import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  BellRing,
  CheckCircle2,
  Cpu,
  Download,
  Edit3,
  FileText,
  Flag,
  ImagePlus,
  Loader2,
  MapPin,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Scale,
  Share2,
  Star,
  ThumbsUp,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CivicComplaintReceiptButton } from '../components/CivicReportPrintView';
import { CivicMap } from '../components/CivicMap';
import { IssueSlaPanel } from '../components/IssueSlaPanel';
import { DataSourceNotice, PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import { ConfirmDialog, EmptyState, Modal } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  aiSummarizeIssue,
  downloadIssueHistoryPdfApi,
  downloadIssuePdfApi,
  recommendDepartmentApi,
  uploadIssueImage,
} from '../services/apiClient';
import {
  addIssueComment,
  appendAdditionalIssueEvidence,
  checkUserFollowedIssue,
  checkUserSupportedIssue,
  citizenDeleteSubmittedIssue,
  citizenUpdateSubmittedIssue,
  citizenVerifyOrReopenIssue,
  fetchAppealsForContext,
  fetchCategories,
  fetchIssuesWithSource,
  runAndPersistIssueAiEnrichment,
  submitAbuseReport,
  submitCitizenAppeal,
  subscribeIssueById,
  subscribeIssueComments,
  subscribeIssueHistory,
  toggleIssueFollow,
  toggleIssueSupport,
} from '../services/civicService';
import { formatIstDate } from '../utils/indiaFormat';
import { compressImageFile, getOriginProvenanceLabel } from '../utils/mediaCapture';
import type {
  AbuseReportRecord,
  AiIssueSummary,
  AppealRecord,
  CivicIssue,
  DepartmentRecommendationResponse,
  IssueComment,
  IssueStatusHistoryEntry,
} from '../types/civic';

export default function IssueDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { firebaseUser, profile } = useAuth();
  const { language, speakText, translateCategoryName } = useLanguage();
  const { pushToast } = useToast();

  const [issue, setIssue] = useState<CivicIssue | null>(null);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('firestore');
  const [history, setHistory] = useState<IssueStatusHistoryEntry[]>([]);
  const [comments, setComments] = useState<IssueComment[]>([]);
  const [appeals, setAppeals] = useState<AppealRecord[]>([]);
  const [supported, setSupported] = useState(false);
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Follow-up photo addition
  const [uploadingMorePhoto, setUploadingMorePhoto] = useState(false);

  // Resolution rating + verification
  const [verifyRemarks, setVerifyRemarks] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [verifying, setVerifying] = useState(false);

  // Formal Appeal form
  const [showAppealForm, setShowAppealForm] = useState(false);
  const [appealReason, setAppealReason] = useState('');
  const [appealEvidenceUrls, setAppealEvidenceUrls] = useState<string[]>([]);
  const [submittingAppeal, setSubmittingAppeal] = useState(false);

  // Abuse Report Modal
  const [abuseTarget, setAbuseTarget] = useState<{
    targetType: 'issue' | 'comment';
    targetId: string;
    label: string;
  } | null>(null);
  const [abuseReason, setAbuseReason] = useState<AbuseReportRecord['reason']>('spam_or_fake');
  const [abuseDetails, setAbuseDetails] = useState('');
  const [submittingAbuse, setSubmittingAbuse] = useState(false);

  const [summarizing, setSummarizing] = useState(false);
  const [aiDigest, setAiDigest] = useState<AiIssueSummary | null>(null);
  const [retryingAi, setRetryingAi] = useState(false);

  // Authority/Admin AI Department Recommendation
  const [recommendingDept, setRecommendingDept] = useState(false);
  const [deptRecommendation, setDeptRecommendation] =
    useState<DepartmentRecommendationResponse | null>(null);

  // Citizen Edit & Withdraw for Submitted reports
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [withdrawDialogOpen, setWithdrawDialogOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  // Live Firestore listeners
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    const unsubIssue = subscribeIssueById(id, (res) => {
      setIssue(res.issue);
      setSource(res.source);
      setLoading(false);
    });
    const unsubHistory = subscribeIssueHistory(id, setHistory);
    const unsubComments = subscribeIssueComments(id, setComments);

    return () => {
      unsubIssue();
      unsubHistory();
      unsubComments();
    };
  }, [id]);

  // Support, Follow & Appeal checks
  useEffect(() => {
    if (!id || !firebaseUser) {
      setSupported(false);
      setFollowing(false);
      setAppeals([]);
      return;
    }
    void Promise.all([
      checkUserSupportedIssue(id, firebaseUser.uid),
      checkUserFollowedIssue(id, firebaseUser.uid),
      fetchAppealsForContext({
        actorRole: profile?.role ?? 'citizen',
        actorUid: firebaseUser.uid,
        actorDepartmentId: profile?.departmentId,
        issueId: id,
      }),
    ]).then(([sup, fol, apls]) => {
      setSupported(sup);
      setFollowing(fol);
      setAppeals(apls);
    });
  }, [id, firebaseUser, profile?.role, profile?.departmentId]);

  const handleToggleSupport = async () => {
    if (!issue) return;
    if (!firebaseUser) {
      pushToast({ title: 'Sign in required to endorse issues', variant: 'info' });
      return;
    }
    if (issue.isDemoSeed && source === 'demonstration') {
      pushToast({
        title: 'Demonstration record',
        message: 'Endorsements are persisted on live Firestore issues.',
        variant: 'info',
      });
      return;
    }
    try {
      const nextCount = await toggleIssueSupport({
        issueId: issue.id,
        uid: firebaseUser.uid,
        currentlySupported: supported,
        currentCount: issue.supportCount,
      });
      setSupported(!supported);
      setIssue({ ...issue, supportCount: nextCount });
      pushToast({
        title: supported ? 'Endorsement removed' : 'Issue endorsed',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not update endorsement',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  const handleToggleFollow = async () => {
    if (!issue) return;
    if (!firebaseUser) {
      pushToast({ title: 'Sign in required to follow issue updates', variant: 'info' });
      return;
    }
    if (issue.isDemoSeed && source === 'demonstration') {
      pushToast({
        title: 'Demonstration record',
        message: 'Follow notifications work on live Firestore reports.',
        variant: 'info',
      });
      return;
    }
    try {
      const nextFollowers = await toggleIssueFollow({
        issueId: issue.id,
        uid: firebaseUser.uid,
        currentlyFollowing: following,
        currentFollowerCount: issue.followerCount ?? 0,
      });
      setFollowing(!following);
      setIssue({ ...issue, followerCount: nextFollowers });
      pushToast({
        title: following ? 'Unfollowed updates' : 'Following issue status & resolution updates',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not update follow status',
        message: err instanceof Error ? err.message : 'Verify email before following.',
        variant: 'error',
      });
    }
  };

  const handleAddFollowUpPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !issue || !firebaseUser) return;
    if ((issue.imageUrls?.length ?? 0) >= 5) {
      pushToast({ title: 'Maximum 5 photos reached for this issue', variant: 'info' });
      return;
    }
    setUploadingMorePhoto(true);
    try {
      const compressed = await compressImageFile(file);
      const uploaded = await uploadIssueImage(compressed.file);
      await appendAdditionalIssueEvidence({
        issue,
        addedUrls: [uploaded.url],
        addedEvidence: [
          {
            url: uploaded.url,
            caption: 'Follow-up citizen photo',
            origin: issue.locationSource ?? 'manual_address',
            capturedAt: new Date().toISOString(),
          },
        ],
      });
      pushToast({ title: 'Follow-up photograph added', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Photo upload failed',
        message: err instanceof Error ? err.message : 'Use JPEG, PNG, or WebP under 5 MB.',
        variant: 'error',
      });
    } finally {
      setUploadingMorePhoto(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue || !firebaseUser || !profile || !commentText.trim()) return;
    if (issue.isDemoSeed && source === 'demonstration') {
      pushToast({
        title: 'Demonstration record',
        message: 'Comments can be posted on live Firestore issues.',
        variant: 'info',
      });
      return;
    }

    setSubmittingComment(true);
    try {
      await addIssueComment({
        issueId: issue.id,
        complaintNumber: issue.complaintNumber,
        issueCitizenId: issue.citizenId,
        assignedAuthorityId: issue.assignedAuthorityId,
        userId: firebaseUser.uid,
        authorName: profile.fullName,
        authorRole: profile.role,
        comment: commentText,
      });
      setCommentText('');
      pushToast({ title: 'Comment posted', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not post comment',
        message: err instanceof Error ? err.message : 'Check email verification status.',
        variant: 'error',
      });
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleCitizenVerification = async (action: 'verify' | 'reopen') => {
    if (!issue || !firebaseUser || !profile) return;
    setVerifying(true);
    try {
      await citizenVerifyOrReopenIssue({
        issue,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
        action,
        remarks: verifyRemarks,
        ...(action === 'verify'
          ? {
              resolutionRating: rating,
              resolutionFeedback: verifyRemarks.trim() || undefined,
            }
          : {}),
      });
      setVerifyRemarks('');
      pushToast({
        title: action === 'verify' ? 'Resolution verified & rated' : 'Complaint reopened',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Verification action failed',
        message: err instanceof Error ? err.message : 'Only the reporting citizen can verify.',
        variant: 'error',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleUploadAppealPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !firebaseUser) return;
    try {
      const compressed = await compressImageFile(file);
      const uploaded = await uploadIssueImage(compressed.file);
      setAppealEvidenceUrls((prev) => [...prev, uploaded.url].slice(0, 5));
    } catch (err) {
      pushToast({
        title: 'Appeal photo rejected',
        message: err instanceof Error ? err.message : 'Upload failed.',
        variant: 'error',
      });
    }
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue || !firebaseUser || !profile) return;
    if (appealReason.trim().length < 10) {
      pushToast({
        title: 'Provide clear appeal justification (at least 10 characters)',
        variant: 'error',
      });
      return;
    }
    setSubmittingAppeal(true);
    try {
      const created = await submitCitizenAppeal({
        issue,
        citizenId: firebaseUser.uid,
        citizenName: profile.fullName,
        reason: appealReason,
        evidenceUrls: appealEvidenceUrls,
      });
      setAppeals((prev) => [created, ...prev]);
      setAppealReason('');
      setAppealEvidenceUrls([]);
      setShowAppealForm(false);
      pushToast({ title: 'Formal appeal submitted for review', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not submit appeal',
        message: err instanceof Error ? err.message : 'Try again later.',
        variant: 'error',
      });
    } finally {
      setSubmittingAppeal(false);
    }
  };

  const handleSubmitAbuse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue || !firebaseUser || !profile || !abuseTarget) return;
    if (abuseDetails.trim().length < 5) {
      pushToast({ title: 'Please explain the concern (min 5 characters)', variant: 'error' });
      return;
    }
    setSubmittingAbuse(true);
    try {
      await submitAbuseReport({
        targetType: abuseTarget.targetType,
        targetId: abuseTarget.targetId,
        issueId: issue.id,
        complaintNumber: issue.complaintNumber,
        reporterUid: firebaseUser.uid,
        reporterName: profile.fullName,
        reason: abuseReason,
        details: abuseDetails,
      });
      setAbuseTarget(null);
      setAbuseDetails('');
      pushToast({ title: 'Report flagged for admin moderation', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not submit flag',
        message: err instanceof Error ? err.message : 'Ensure your email is verified.',
        variant: 'error',
      });
    } finally {
      setSubmittingAbuse(false);
    }
  };

  const handleGenerateAiSummary = async () => {
    if (!issue || !firebaseUser) {
      pushToast({ title: 'Sign in required for AI complaint summary', variant: 'info' });
      return;
    }
    setSummarizing(true);
    try {
      const digest = await aiSummarizeIssue({
        complaintNumber: issue.complaintNumber,
        title: issue.title,
        description: issue.description,
        status: issue.status,
        priority: issue.priority,
        officialRemarks: issue.officialRemarks,
        resolutionDescription: issue.resolutionDescription,
      });
      setAiDigest(digest);
    } catch (err) {
      pushToast({
        title: 'AI summary unavailable',
        message: err instanceof Error ? err.message : 'Unable to summarize complaint.',
        variant: 'error',
      });
    } finally {
      setSummarizing(false);
    }
  };

  const handleRetryAiEnrichment = async () => {
    if (!issue || !firebaseUser) return;
    setRetryingAi(true);
    try {
      const [cats, allIssues] = await Promise.all([fetchCategories(), fetchIssuesWithSource()]);
      const res = await runAndPersistIssueAiEnrichment({
        issue,
        categories: cats,
        existingIssues: allIssues.issues,
      });
      if (res.status === 'completed') {
        pushToast({ title: 'AI triage enrichment completed', variant: 'success' });
      } else {
        pushToast({
          title: 'AI analysis failed',
          message: res.error || 'Gemini service temporarily unavailable.',
          variant: 'error',
        });
      }
    } finally {
      setRetryingAi(false);
    }
  };

  const handleRecommendDepartment = async () => {
    if (!issue || !firebaseUser) return;
    setRecommendingDept(true);
    try {
      const rec = await recommendDepartmentApi({
        issueId: issue.id,
        title: issue.title,
        description: issue.description,
        categoryName: issue.categoryName,
        areaWard: issue.areaWard,
      });
      setDeptRecommendation(rec);
    } catch (err) {
      pushToast({
        title: 'Department recommendation unavailable',
        message: err instanceof Error ? err.message : 'Unable to suggest department.',
        variant: 'error',
      });
    } finally {
      setRecommendingDept(false);
    }
  };

  const handleOpenEditModal = () => {
    if (!issue) return;
    setEditTitle(issue.title);
    setEditDescription(issue.description);
    setEditModalOpen(true);
  };

  const handleSaveCitizenEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue || !firebaseUser || !profile) return;
    setSavingEdit(true);
    try {
      await citizenUpdateSubmittedIssue({
        issue,
        citizenUid: firebaseUser.uid,
        citizenName: profile.fullName,
        title: editTitle,
        description: editDescription,
      });
      setEditModalOpen(false);
      pushToast({ title: 'Complaint details updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not update complaint',
        message: err instanceof Error ? err.message : 'Ensure complaint is still in Submitted status.',
        variant: 'error',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleWithdrawComplaint = async () => {
    if (!issue || !firebaseUser) return;
    setWithdrawing(true);
    try {
      await citizenDeleteSubmittedIssue({
        issue,
        citizenUid: firebaseUser.uid,
      });
      setWithdrawDialogOpen(false);
      pushToast({ title: 'Complaint withdrawn and removed', variant: 'info' });
      navigate('/my-reports');
    } catch (err) {
      pushToast({
        title: 'Could not withdraw complaint',
        message: err instanceof Error ? err.message : 'Only Submitted complaints can be withdrawn.',
        variant: 'error',
      });
    } finally {
      setWithdrawing(false);
    }
  };

  const isOwner = Boolean(firebaseUser && issue && issue.citizenId === firebaseUser.uid);
  const canCitizenModifySubmitted = Boolean(
    isOwner && issue && !issue.isDemoSeed && issue.status === 'Submitted'
  );
  const canAddEvidence = Boolean(
    isOwner &&
      issue &&
      !issue.isDemoSeed &&
      !['Resolved', 'Verified'].includes(issue.status) &&
      (issue.imageUrls?.length ?? 0) < 5
  );
  const isAuthorityOrAdmin = Boolean(
    profile && (profile.role === 'authority' || profile.role === 'admin')
  );
  const canRetryAi = Boolean(
    firebaseUser &&
      issue &&
      !issue.isDemoSeed &&
      (isOwner || isAuthorityOrAdmin) &&
      (issue.aiAnalysisStatus === 'failed' ||
        issue.aiAnalysisStatus === 'pending' ||
        !issue.aiAnalysisStatus)
  );

  return (
    <div className="ct-aurora-bg min-h-screen text-[var(--ct-ink)]">
      <Navbar />
      <main className="ct-animate-fade-in mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/map"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Public Map
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            {issue && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const ok = speakText(
                      `${issue.complaintNumber}. ${issue.title}. Status: ${issue.status}. ${issue.description}`
                    );
                    if (!ok) {
                      pushToast({
                        title: 'Speech playback unavailable in this browser',
                        variant: 'info',
                      });
                    }
                  }}
                  className="print:hidden ct-neu ct-btn-press inline-flex h-[38px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
                  <span>Read Aloud</span>
                </button>
                <CivicComplaintReceiptButton label="Print Receipt" />
              </>
            )}
            <Link
              to="/nearby"
              className="text-xs font-semibold text-[var(--ct-accent)] hover:underline"
            >
              Browse Nearby Issues →
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="mt-6 h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]" />
        ) : !issue ? (
          <div className="mt-6">
            <EmptyState
              title="Issue not found"
              description="The requested civic report could not be located."
              action={
                <Link
                  to="/map"
                  className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-sm font-medium text-white dark:bg-[var(--ct-brand)]"
                >
                  Browse Public Map
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {source === 'demonstration' && <DataSourceNotice source="demonstration" compact />}

            {/* Primary Issue Header Card */}
            <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 sm:p-8 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-slate-400">
                    <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-100">
                      {issue.complaintNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {translateCategoryName(issue.categoryId, issue.categoryName)}
                      {issue.subcategory ? ` (${issue.subcategory})` : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Submitted {formatIstDate(issue.createdAt, true)}
                    </span>
                  </div>
                  <h1 className="mt-2 font-display text-2xl font-bold text-balance text-[#0F172A] sm:text-3xl dark:text-slate-100">
                    {issue.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <PriorityIndicator priority={issue.priority} />
                  <StatusBadge status={issue.status} />

                  <button
                    type="button"
                    onClick={handleToggleSupport}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      supported
                        ? 'border-[var(--color-selection-border)] bg-[var(--ct-brand)] text-white dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-brand)]'
                        : 'border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span className="font-mono tabular-nums">{issue.supportCount}</span>
                    <span>{supported ? 'Supported' : 'Support'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleFollow}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      following
                        ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-300'
                        : 'border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]'
                    }`}
                  >
                    {following ? (
                      <BellRing className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                    ) : (
                      <Bell className="h-3.5 w-3.5" />
                    )}
                    <span className="font-mono tabular-nums">{issue.followerCount ?? 0}</span>
                    <span>{following ? 'Following' : 'Follow'}</span>
                  </button>

                  {canCitizenModifySubmitted && (
                    <>
                      <button
                        type="button"
                        onClick={handleOpenEditModal}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWithdrawDialogOpen(true)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50 dark:border-red-900 dark:bg-[var(--ct-surface-subtle)] dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Withdraw</span>
                      </button>
                    </>
                  )}

                  {firebaseUser && !issue.isDemoSeed && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          downloadIssuePdfApi(issue.id, issue.complaintNumber).catch((err) =>
                            pushToast({
                              title: 'PDF export unavailable',
                              message: err instanceof Error ? err.message : 'Unable to download PDF.',
                              variant: 'error',
                            })
                          )
                        }
                        className="ct-btn-outline inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        <Download className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
                        <span>Download PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadIssueHistoryPdfApi(issue.id, issue.complaintNumber).catch((err) =>
                            pushToast({
                              title: 'History PDF unavailable',
                              message: err instanceof Error ? err.message : 'Unable to download history PDF.',
                              variant: 'error',
                            })
                          )
                        }
                        className="ct-btn-outline inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        <FileText className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
                        <span>History PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(window.location.href);
                          pushToast({ title: 'Complaint link copied', variant: 'info' });
                        }}
                        aria-label="Copy complaint link"
                        className="ct-btn-outline inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAbuseTarget({
                            targetType: 'issue',
                            targetId: issue.id,
                            label: issue.complaintNumber,
                          })
                        }
                        title="Flag spam, abusive text, or accidental PII exposure"
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:border-red-200 hover:text-[#DC2626] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400 dark:hover:border-red-900 dark:hover:text-red-400"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Report</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="min-w-0 space-y-5 lg:col-span-7">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                      Description
                    </h2>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#475569] dark:text-slate-400">
                      {issue.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-xs text-[#475569] dark:border-[var(--ct-border)] dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                      <span>
                        {issue.locationAddress} ({issue.areaWard}
                        {issue.pinCode ? ` · PIN ${issue.pinCode}` : ''})
                      </span>
                    </span>
                    {issue.locationSource && (
                      <span className="font-medium text-[#0F172A] dark:text-slate-200">
                        Pin source:{' '}
                        {language === 'hi'
                          ? getOriginProvenanceLabel(issue.locationSource).hiLabel
                          : getOriginProvenanceLabel(issue.locationSource).label}
                      </span>
                    )}
                    {issue.assignedDepartmentName && (
                      <span>
                        Assigned Department:{' '}
                        <strong className="text-[#0F172A] dark:text-slate-100">
                          {issue.assignedDepartmentName}
                        </strong>
                      </span>
                    )}
                    {issue.whenStarted && (
                      <span>
                        Started:{' '}
                        <strong className="text-[#0F172A] dark:text-slate-100">
                          {issue.whenStarted.replace(/_/g, ' ')}
                        </strong>
                        {issue.isOngoing ? ' (ongoing)' : ''}
                      </span>
                    )}
                    {issue.fieldCheckInAt && (
                      <span className="text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        Officer site check-in logged: {formatIstDate(issue.fieldCheckInAt, true)}
                      </span>
                    )}
                  </div>

                  {issue.officialRemarks && (
                    <div className="rounded-lg border border-[var(--color-selection-border)] bg-[var(--color-selection-background)]/50 p-4 dark:border-[var(--color-selection-border)] dark:bg-emerald-950/30">
                      <p className="text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        Official Authority Decision &amp; Remarks
                      </p>
                      <p className="mt-1 text-sm text-[#0F172A] dark:text-slate-100">
                        {issue.officialRemarks}
                      </p>
                    </div>
                  )}

                  {/* AI Recommendation (Advisory) */}
                  <div className="space-y-2.5 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                        <Cpu className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        <span>AI Advisory Analysis</span>
                        {issue.aiAnalysisStatus && (
                          <span className="font-mono text-[11px] font-normal text-[#475569] dark:text-slate-400">
                            ({issue.aiAnalysisStatus})
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {canRetryAi && (
                          <button
                            type="button"
                            disabled={retryingAi}
                            onClick={handleRetryAiEnrichment}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]"
                          >
                            <RefreshCw className={`h-3 w-3 ${retryingAi ? 'animate-spin' : ''}`} />
                            <span>{retryingAi ? 'Retrying...' : 'Retry AI Analysis'}</span>
                          </button>
                        )}
                        {isAuthorityOrAdmin && !issue.isDemoSeed && (
                          <button
                            type="button"
                            disabled={recommendingDept}
                            onClick={handleRecommendDepartment}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]"
                          >
                            {recommendingDept && <Loader2 className="h-3 w-3 animate-spin" />}
                            <span>Suggest Department</span>
                          </button>
                        )}
                        {firebaseUser && (
                          <button
                            type="button"
                            disabled={summarizing}
                            onClick={handleGenerateAiSummary}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-selection-border)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)] dark:text-[var(--color-selection-text)] dark:hover:bg-emerald-950/40"
                          >
                            {summarizing && <Loader2 className="h-3 w-3 animate-spin" />}
                            <span>{summarizing ? 'Summarizing...' : 'AI Status Digest'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {(issue.aiSummary || issue.aiExplainabilitySummary) && (
                      <p className="text-xs leading-relaxed text-[#475569] dark:text-slate-400">
                        {issue.aiSummary || issue.aiExplainabilitySummary}
                      </p>
                    )}

                    {(issue.aiRecommendedCategory || issue.aiRecommendedPriority) && (
                      <p className="text-[11px] text-[#475569] dark:text-slate-400">
                        AI Proposed: {issue.aiRecommendedCategory || issue.categoryName} ·{' '}
                        {issue.aiRecommendedPriority || issue.priority} priority
                        {typeof issue.aiConfidence === 'number'
                          ? ` (${Math.round(issue.aiConfidence * 100)}% confidence)`
                          : ''}
                        {' — '}Official classification: {issue.categoryName} / {issue.priority}.
                      </p>
                    )}

                    {deptRecommendation && (
                      <div className="space-y-1 border-t border-slate-200 pt-2.5 text-xs dark:border-[var(--ct-border)]">
                        <p className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                          Recommended Municipal Unit: {deptRecommendation.recommendedDepartmentName}{' '}
                          ({Math.round(deptRecommendation.confidence * 100)}% confidence)
                        </p>
                        <p className="text-[#475569] dark:text-slate-400">
                          {deptRecommendation.rationale}
                        </p>
                      </div>
                    )}

                    {aiDigest && (
                      <div className="space-y-1.5 border-t border-slate-200 pt-2.5 text-xs dark:border-[var(--ct-border)]">
                        <p className="font-medium text-[#0F172A] dark:text-slate-100">
                          {aiDigest.conciseSummary}
                        </p>
                        <ul className="list-disc pl-4 text-[#475569] dark:text-slate-400">
                          {aiDigest.keyFacts.map((fact) => (
                            <li key={fact}>{fact}</li>
                          ))}
                        </ul>
                        <p className="text-[11px] text-[#475569] dark:text-slate-400">
                          {aiDigest.verificationStatusNote}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Submitted Photographs + Follow-up Upload */}
                  {(issue.imageUrls.length > 0 || canAddEvidence) && (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                          Submitted Photographs ({issue.imageUrls.length}/5)
                        </h2>
                        {canAddEvidence && (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--color-selection-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)] dark:text-[var(--color-selection-text)] dark:hover:bg-emerald-950/40">
                            {uploadingMorePhoto ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ImagePlus className="h-3.5 w-3.5" />
                            )}
                            <span>Add Follow-up Photo</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              disabled={uploadingMorePhoto}
                              onChange={handleAddFollowUpPhoto}
                              className="sr-only"
                            />
                          </label>
                        )}
                      </div>

                      {issue.imageUrls.length > 0 && (
                        <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                          {issue.imageUrls.map((url, idx) => {
                            const evMeta = issue.photoEvidence?.[idx];
                            return (
                              <div
                                key={url + idx}
                                className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                              >
                                <img
                                  src={url}
                                  alt={`Submitted evidence ${idx + 1} for ${issue.complaintNumber}`}
                                  referrerPolicy="no-referrer"
                                  className="h-44 w-full object-cover"
                                />
                                {evMeta && (
                                  <div className="border-t border-slate-100 px-2.5 py-1.5 text-[11px] text-[#475569] dark:border-[var(--ct-border)] dark:text-slate-400">
                                    <p className="font-medium text-[#0F172A] dark:text-slate-200">
                                      {evMeta.caption ||
                                        getOriginProvenanceLabel(evMeta.origin).label}
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="min-w-0 lg:col-span-5">
                  <CivicMap
                    issues={[issue]}
                    selectedIssueId={issue.id}
                    pickedCoords={{ lat: issue.latitude, lng: issue.longitude }}
                    center={[issue.latitude, issue.longitude]}
                    zoom={15}
                    heightClass="h-[380px] lg:h-[480px]"
                  />
                  <p className="mt-2 font-mono text-xs text-[#475569] tabular-nums dark:text-slate-400">
                    Coordinates: {issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}
                  </p>
                </div>
              </div>
            </section>

            {/* Resolution Evidence, Citizen Rating, Reopen & Formal Appeals */}
            {(issue.status === 'Resolved' ||
              issue.status === 'Verified' ||
              issue.status === 'Reopened' ||
              issue.beforeImageUrl ||
              issue.afterImageUrl ||
              appeals.length > 0) && (
              <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                  Resolution Evidence, Citizen Rating &amp; Appeals
                </h2>
                {issue.resolutionDescription && (
                  <p className="mt-1.5 text-sm text-[#475569] dark:text-slate-400">
                    {issue.resolutionDescription}
                  </p>
                )}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {issue.beforeImageUrl && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-[#475569] dark:text-slate-400">
                        Before Repair
                      </p>
                      <img
                        src={issue.beforeImageUrl}
                        alt="Before municipal repair"
                        referrerPolicy="no-referrer"
                        className="h-52 w-full rounded-lg border border-slate-200 object-cover dark:border-[var(--ct-border)]"
                      />
                    </div>
                  )}
                  {issue.afterImageUrl && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        After Repair
                      </p>
                      <img
                        src={issue.afterImageUrl}
                        alt="After municipal repair"
                        referrerPolicy="no-referrer"
                        className="h-52 w-full rounded-lg border border-[var(--color-selection-border)] object-cover dark:border-[var(--color-selection-border)]"
                      />
                    </div>
                  )}
                </div>

                {typeof issue.resolutionRating === 'number' && (
                  <div className="mt-4 rounded-lg border border-[var(--color-selection-border)] bg-[var(--color-selection-background)]/40 p-3.5 text-xs dark:border-[var(--color-selection-border)] dark:bg-emerald-950/30">
                    <p className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                      Citizen Resolution Rating: {issue.resolutionRating} / 5 Stars
                    </p>
                    {issue.resolutionFeedback && (
                      <p className="mt-1 text-[#0F172A] dark:text-slate-200">
                        {issue.resolutionFeedback}
                      </p>
                    )}
                  </div>
                )}

                {issue.status === 'Resolved' && isOwner && !issue.isDemoSeed && (
                  <div className="mt-6 space-y-4 rounded-xl border border-[var(--color-selection-border)] bg-[var(--color-selection-background)]/50 p-5 dark:border-[var(--color-selection-border)] dark:bg-emerald-950/25">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        Verify Completion &amp; Rate Resolution Quality
                      </h3>
                      <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                        Inspect the after-repair evidence above. Rate and verify if resolved, or
                        reopen / submit a formal appeal with counter-evidence if incomplete.
                      </p>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-[#0F172A] dark:text-slate-200">
                        Quality Rating (1–5 Stars)
                      </span>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setRating(starVal)}
                            aria-label={`Rate ${starVal} out of 5`}
                            className={`rounded-md border p-1.5 transition-colors ${
                              starVal <= rating
                                ? 'border-amber-400 bg-amber-50 text-amber-500 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-400'
                                : 'border-slate-200 bg-white text-slate-300 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-600'
                            }`}
                          >
                            <Star className="h-4 w-4 fill-current" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      value={verifyRemarks}
                      onChange={(e) => setVerifyRemarks(e.target.value)}
                      rows={2}
                      placeholder="Optional feedback on repair quality or incomplete work..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
                    />

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleCitizenVerification('verify')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Verify &amp; Submit {rating}-Star Rating</span>
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleCitizenVerification('reopen')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:bg-[var(--ct-surface)] dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Reopen Complaint</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAppealForm((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
                      >
                        <Scale className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        <span>{showAppealForm ? 'Cancel Appeal' : 'File Formal Appeal'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {isOwner &&
                  !issue.isDemoSeed &&
                  (issue.status === 'Reopened' || issue.status === 'Verified') && (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => setShowAppealForm((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]"
                      >
                        <Scale className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        <span>{showAppealForm ? 'Hide Appeal Form' : 'Submit Formal Appeal'}</span>
                      </button>
                    </div>
                  )}

                {showAppealForm && (
                  <form
                    onSubmit={handleSubmitAppeal}
                    className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                  >
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                      Submit Appeal with Counter-Evidence (Reviewed by Department Head / Admin)
                    </p>
                    <textarea
                      rows={3}
                      value={appealReason}
                      onChange={(e) => setAppealReason(e.target.value)}
                      placeholder="Explain why the resolution was premature or unsatisfactory (at least 10 characters)..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100">
                        <ImagePlus className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        <span>Attach Counter-Evidence Photo ({appealEvidenceUrls.length}/5)</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleUploadAppealPhoto}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={submittingAppeal}
                        className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                      >
                        {submittingAppeal ? 'Submitting Appeal...' : 'Submit Appeal'}
                      </button>
                    </div>
                  </form>
                )}

                {appeals.length > 0 && (
                  <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 dark:border-[var(--ct-border)]">
                    <h3 className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                      Appeal History ({appeals.length})
                    </h3>
                    {appeals.map((apl) => (
                      <div
                        key={apl.id}
                        className="rounded-lg border border-slate-200 bg-[var(--ct-canvas)] p-3 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold capitalize text-[#0F172A] dark:text-slate-100">
                            Status: {apl.status.replace('_', ' ')}
                          </span>
                          <span className="font-mono text-[#475569] dark:text-slate-400">
                            {formatIstDate(apl.createdAt, true)}
                          </span>
                        </div>
                        <p className="mt-1 text-[#0F172A] dark:text-slate-200">{apl.reason}</p>
                        {apl.reviewNote && (
                          <p className="mt-1 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                            Reviewer note ({apl.reviewerName || 'Official'}): {apl.reviewNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* SLA & Escalation Panel */}
            <IssueSlaPanel issue={issue} />

            {/* Status Timeline & Community Comments */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="min-w-0 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                  Status Timeline (IST)
                </h2>
                <ol className="mt-4 space-y-4">
                  {history.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-col gap-1 border-b border-slate-100 pb-3 last:border-0 dark:border-[var(--ct-border)]"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                          {entry.newStatus}
                        </span>
                        <span className="font-mono text-[#475569] tabular-nums dark:text-slate-400">
                          {formatIstDate(entry.createdAt, true)}
                        </span>
                      </div>
                      <p className="text-sm text-[#0F172A] dark:text-slate-100">{entry.remarks}</p>
                      <p className="text-xs text-[#475569] dark:text-slate-400">
                        Updated by {entry.changedByName} ({entry.changedByRole})
                      </p>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="min-w-0 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                    Public Comments ({comments.length})
                  </h2>
                </div>

                <div className="mt-4 space-y-3">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-slate-100 bg-[var(--ct-canvas)] p-3.5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
                        <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                          {c.authorName} · {c.authorRole}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums">
                            {formatIstDate(c.createdAt)}
                          </span>
                          {firebaseUser && !issue.isDemoSeed && (
                            <button
                              type="button"
                              onClick={() =>
                                setAbuseTarget({
                                  targetType: 'comment',
                                  targetId: c.id,
                                  label: `comment by ${c.authorName}`,
                                })
                              }
                              aria-label={`Report comment by ${c.authorName}`}
                              className="text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400"
                            >
                              <Flag className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 text-sm text-[#0F172A] dark:text-slate-200">{c.comment}</p>
                    </div>
                  ))}
                </div>

                {firebaseUser ? (
                  <form onSubmit={handlePostComment} className="mt-4 space-y-2.5">
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      rows={2}
                      placeholder="Add an on-the-ground observation or update..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={submittingComment || !commentText.trim()}
                      className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                    >
                      {submittingComment ? 'Posting...' : 'Post Comment'}
                    </button>
                  </form>
                ) : (
                  <p className="mt-4 text-xs text-[#475569] dark:text-slate-400">
                    <Link
                      to="/login"
                      className="font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                    >
                      Sign in
                    </Link>{' '}
                    to endorse, follow, or comment on this report.
                  </p>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Citizen Edit Submitted Complaint Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Submitted Complaint"
      >
        <form onSubmit={handleSaveCitizenEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200">
              Complaint Title
            </label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              minLength={5}
              maxLength={160}
              required
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200">
              Detailed Description
            </label>
            <textarea
              rows={4}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              minLength={15}
              maxLength={4000}
              required
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-[#0F172A] dark:border-[var(--ct-border)] dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Citizen Withdraw Submitted Complaint Dialog */}
      <ConfirmDialog
        open={withdrawDialogOpen}
        onClose={() => setWithdrawDialogOpen(false)}
        onConfirm={handleWithdrawComplaint}
        title="Withdraw Submitted Complaint"
        message="This permanently removes your complaint while it is still in Submitted status. You cannot undo this action."
        confirmLabel="Withdraw Complaint"
        destructive
        loading={withdrawing}
      />

      {/* Abuse / Moderation Flag Modal */}
      {abuseTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report Content for Moderation"
          className="fixed inset-0 z-[1000] flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleSubmitAbuse}
            className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 ct-safe-pb shadow-xl sm:rounded-xl sm:p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
          >
            <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
              Flag Content ({abuseTarget.label})
            </h2>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200">
                Reason
              </label>
              <select
                value={abuseReason}
                onChange={(e) => setAbuseReason(e.target.value as AbuseReportRecord['reason'])}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
              >
                <option value="spam_or_fake">Spam or fake report</option>
                <option value="abusive_language">Abusive or offensive content</option>
                <option value="privacy_pii_exposure">Personal phone / PII exposed</option>
                <option value="duplicate_abuse">Coordinated duplicate abuse</option>
                <option value="other">Other civic violation</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200">
                Details
              </label>
              <textarea
                rows={3}
                value={abuseDetails}
                onChange={(e) => setAbuseDetails(e.target.value)}
                placeholder="Briefly describe the issue for platform moderators..."
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAbuseTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-[#0F172A] dark:border-[var(--ct-border)] dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingAbuse}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {submittingAbuse ? 'Submitting...' : 'Submit Flag'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
