import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Loader2,
  MapPin,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  ThumbsUp,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CivicMap } from '../components/CivicMap';
import { DataSourceNotice, PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import { EmptyState } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { aiSummarizeIssue } from '../services/apiClient';
import {
  addIssueComment,
  checkUserSupportedIssue,
  citizenVerifyOrReopenIssue,
  fetchCategories,
  fetchIssueById,
  fetchIssueComments,
  fetchIssueHistory,
  fetchIssuesWithSource,
  runAndPersistIssueAiEnrichment,
  toggleIssueSupport,
} from '../services/civicService';
import type {
  AiIssueSummary,
  CivicIssue,
  IssueComment,
  IssueStatusHistoryEntry,
} from '../types/civic';

export default function IssueDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { firebaseUser, profile } = useAuth();
  const { pushToast } = useToast();

  const [issue, setIssue] = useState<CivicIssue | null>(null);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('firestore');
  const [history, setHistory] = useState<IssueStatusHistoryEntry[]>([]);
  const [comments, setComments] = useState<IssueComment[]>([]);
  const [supported, setSupported] = useState(false);
  const [loading, setLoading] = useState(true);

  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [verifyRemarks, setVerifyRemarks] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [aiDigest, setAiDigest] = useState<AiIssueSummary | null>(null);
  const [retryingAi, setRetryingAi] = useState(false);

  const loadIssueData = async () => {
    if (!id) return;
    setLoading(true);
    const [res, hist, cmts] = await Promise.all([
      fetchIssueById(id),
      fetchIssueHistory(id),
      fetchIssueComments(id),
    ]);
    setIssue(res.issue);
    setSource(res.source);
    setHistory(hist);
    setComments(cmts);
    if (firebaseUser && res.issue) {
      const hasSupported = await checkUserSupportedIssue(res.issue.id, firebaseUser.uid);
      setSupported(hasSupported);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadIssueData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, firebaseUser?.uid]);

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

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue || !firebaseUser || !profile) return;
    if (!commentText.trim()) return;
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
        userId: firebaseUser.uid,
        authorName: profile.fullName,
        authorRole: profile.role,
        comment: commentText,
      });
      setCommentText('');
      await loadIssueData();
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
      });
      setVerifyRemarks('');
      await loadIssueData();
      pushToast({
        title: action === 'verify' ? 'Resolution verified' : 'Complaint reopened',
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
        await loadIssueData();
      } else {
        pushToast({
          title: 'AI analysis failed',
          message: res.error || 'Gemini service temporarily unavailable.',
          variant: 'error',
        });
        await loadIssueData();
      }
    } finally {
      setRetryingAi(false);
    }
  };

  const isOwner = Boolean(firebaseUser && issue && issue.citizenId === firebaseUser.uid);
  const canRetryAi = Boolean(
    firebaseUser &&
      issue &&
      !issue.isDemoSeed &&
      (isOwner || profile?.role === 'authority' || profile?.role === 'admin') &&
      (issue.aiAnalysisStatus === 'failed' ||
        issue.aiAnalysisStatus === 'pending' ||
        !issue.aiAnalysisStatus)
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/map"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Public Issues
        </Link>

        {loading ? (
          <div className="mt-6 h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : !issue ? (
          <div className="mt-6">
            <EmptyState
              title="Issue not found"
              description="The requested civic report could not be located."
              action={
                <Link
                  to="/map"
                  className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white"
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
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-mono font-semibold text-[#111827]">
                      {issue.complaintNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{issue.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Submitted {new Date(issue.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h1 className="mt-2 font-display text-2xl font-bold text-[#111827] sm:text-3xl">
                    {issue.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <PriorityIndicator priority={issue.priority} />
                  <StatusBadge status={issue.status} />
                  <button
                    type="button"
                    onClick={handleToggleSupport}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      supported
                        ? 'border-[#14532D] bg-[#14532D] text-white'
                        : 'border-slate-200 bg-white text-[#111827] hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span className="font-mono tabular-nums">{issue.supportCount}</span>
                    <span>{supported ? 'Supported' : 'Support'}</span>
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="min-w-0 space-y-5 lg:col-span-7">
                  <div>
                    <h2 className="text-sm font-semibold text-[#111827]">Description</h2>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#64748B]">
                      {issue.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#14532D]" />
                      {issue.locationAddress} ({issue.areaWard})
                    </span>
                    {issue.assignedDepartmentName && (
                      <span>
                        Assigned Department:{' '}
                        <strong className="text-[#111827]">{issue.assignedDepartmentName}</strong>
                      </span>
                    )}
                  </div>

                  {issue.officialRemarks && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                      <p className="text-xs font-semibold text-[#14532D]">
                        Official Authority Decision & Remarks
                      </p>
                      <p className="mt-1 text-sm text-[#111827]">{issue.officialRemarks}</p>
                    </div>
                  )}

                  {/* AI Recommendation (Advisory) vs Official State */}
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                        <Cpu className="h-3.5 w-3.5 text-[#14532D]" />
                        <span>AI Advisory Analysis</span>
                        {issue.aiAnalysisStatus && (
                          <span className="font-mono text-[11px] font-normal text-[#64748B]">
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
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111827] hover:bg-slate-50"
                          >
                            <RefreshCw className={`h-3 w-3 ${retryingAi ? 'animate-spin' : ''}`} />
                            <span>{retryingAi ? 'Retrying...' : 'Retry AI Analysis'}</span>
                          </button>
                        )}
                        {firebaseUser && (
                          <button
                            type="button"
                            disabled={summarizing}
                            onClick={handleGenerateAiSummary}
                            className="inline-flex items-center gap-1 rounded-md border border-[#14532D] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#14532D] hover:bg-emerald-50"
                          >
                            {summarizing && <Loader2 className="h-3 w-3 animate-spin" />}
                            <span>{summarizing ? 'Summarizing...' : 'AI Status Digest'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {(issue.aiSummary || issue.aiExplainabilitySummary) && (
                      <p className="text-xs leading-relaxed text-[#64748B]">
                        {issue.aiSummary || issue.aiExplainabilitySummary}
                      </p>
                    )}

                    {(issue.aiRecommendedCategory || issue.aiRecommendedPriority) && (
                      <p className="text-[11px] text-[#64748B]">
                        AI Proposed: {issue.aiRecommendedCategory || issue.categoryName} ·{' '}
                        {issue.aiRecommendedPriority || issue.priority} priority
                        {typeof issue.aiConfidence === 'number'
                          ? ` (${Math.round(issue.aiConfidence * 100)}% confidence)`
                          : ''}
                        {' — '}
                        Official decision remains {issue.categoryName} / {issue.priority}.
                      </p>
                    )}

                    {!issue.aiSummary &&
                      !issue.aiExplainabilitySummary &&
                      !issue.aiRecommendedCategory &&
                      !issue.aiRecommendedPriority &&
                      !aiDigest && (
                        <p className="text-xs leading-relaxed text-[#64748B]">
                          {firebaseUser
                            ? 'No automated triage summary is attached to this record yet. Use AI Status Digest above to generate an explainable overview.'
                            : 'No automated triage summary is attached to this record yet. Sign in to generate an on-demand AI status digest; official status and priority are always set by municipal officers.'}
                        </p>
                      )}

                    {aiDigest && (
                      <div className="space-y-1.5 border-t border-slate-200 pt-2.5 text-xs">
                        <p className="font-medium text-[#111827]">{aiDigest.conciseSummary}</p>
                        <ul className="list-disc pl-4 text-[#64748B]">
                          {aiDigest.keyFacts.map((fact) => (
                            <li key={fact}>{fact}</li>
                          ))}
                        </ul>
                        <p className="text-[11px] text-[#64748B]">
                          {aiDigest.verificationStatusNote}
                        </p>
                      </div>
                    )}
                  </div>

                  {issue.imageUrls.length > 0 && (
                    <div>
                      <h2 className="text-sm font-semibold text-[#111827]">Submitted Photographs</h2>
                      <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                        {issue.imageUrls.map((url, idx) => (
                          <img
                            key={url + idx}
                            src={url}
                            alt={`Submitted evidence ${idx + 1} for ${issue.complaintNumber}`}
                            referrerPolicy="no-referrer"
                            className="h-48 w-full rounded-lg border border-slate-200 object-cover"
                          />
                        ))}
                      </div>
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
                    heightClass="h-72"
                  />
                  <p className="mt-2 font-mono text-xs text-[#64748B] tabular-nums">
                    Coordinates: {issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}
                  </p>
                </div>
              </div>
            </section>

            {/* Resolution Evidence & Citizen Verification */}
            {(issue.status === 'Resolved' ||
              issue.status === 'Verified' ||
              issue.beforeImageUrl ||
              issue.afterImageUrl) && (
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Resolution Evidence & Verification
                </h2>
                {issue.resolutionDescription && (
                  <p className="mt-1.5 text-sm text-[#64748B]">{issue.resolutionDescription}</p>
                )}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {issue.beforeImageUrl && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-[#64748B]">Before Repair</p>
                      <img
                        src={issue.beforeImageUrl}
                        alt="Before municipal repair"
                        referrerPolicy="no-referrer"
                        className="h-52 w-full rounded-lg border border-slate-200 object-cover"
                      />
                    </div>
                  )}
                  {issue.afterImageUrl && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-[#14532D]">After Repair</p>
                      <img
                        src={issue.afterImageUrl}
                        alt="After municipal repair"
                        referrerPolicy="no-referrer"
                        className="h-52 w-full rounded-lg border border-emerald-200 object-cover"
                      />
                    </div>
                  )}
                </div>

                {issue.status === 'Resolved' && isOwner && !issue.isDemoSeed && (
                  <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
                    <h3 className="text-sm font-semibold text-[#14532D]">
                      Citizen Resolution Verification
                    </h3>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Inspect the after-repair evidence above. Confirm if the public issue has been
                      satisfactorily resolved, or reopen the ticket if work remains incomplete.
                    </p>
                    <textarea
                      value={verifyRemarks}
                      onChange={(e) => setVerifyRemarks(e.target.value)}
                      rows={2}
                      placeholder="Optional verification note..."
                      className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                    />
                    <div className="mt-3 flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleCitizenVerification('verify')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Verify & Close Issue
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleCitizenVerification('reopen')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50 disabled:opacity-50"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Reopen Complaint
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Status Timeline & Community Comments */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Status Timeline
                </h2>
                <ol className="mt-4 space-y-4">
                  {history.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-col gap-1 border-b border-slate-100 pb-3 last:border-0"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#14532D]">{entry.newStatus}</span>
                        <span className="font-mono text-[#64748B] tabular-nums">
                          {new Date(entry.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-[#111827]">{entry.remarks}</p>
                      <p className="text-xs text-[#64748B]">
                        Updated by {entry.changedByName} ({entry.changedByRole})
                      </p>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#14532D]" />
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Public Comments ({comments.length})
                  </h2>
                </div>

                <div className="mt-4 space-y-3">
                  {comments.map((c) => (
                    <div key={c.id} className="rounded-lg border border-slate-100 bg-[#F8FAFC] p-3.5">
                      <div className="flex items-center justify-between text-xs text-[#64748B]">
                        <span className="font-semibold text-[#111827]">
                          {c.authorName} · {c.authorRole}
                        </span>
                        <span className="font-mono tabular-nums">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-[#111827]">{c.comment}</p>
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submittingComment || !commentText.trim()}
                      className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                    >
                      {submittingComment ? 'Posting...' : 'Post Comment'}
                    </button>
                  </form>
                ) : (
                  <p className="mt-4 text-xs text-[#64748B]">
                    <Link to="/login" className="font-semibold text-[#14532D] hover:underline">
                      Sign in
                    </Link>{' '}
                    to endorse this report or post a public update.
                  </p>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
