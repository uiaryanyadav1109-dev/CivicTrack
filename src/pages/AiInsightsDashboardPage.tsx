import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Layers,
  Loader2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { DataSourceNotice, PriorityIndicator } from '../components/StatusAndPriority';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  aiAskAuthorityAssistant,
  aiGenerateAuthorityInsights,
} from '../services/apiClient';
import {
  authorityReviewDuplicateCandidate,
  authorityReviewPriorityRec,
  authoritySaveRecurringInsight,
  authorityUpdateRecurringInsightStatus,
  fetchAiConsoleCollections,
  fetchIssuesWithSource,
} from '../services/civicService';
import { ISSUE_PRIORITIES } from '../utils/civicLogic';
import type {
  AiAnalysisRecord,
  AiInsightsReport,
  AiPriorityRecommendationRecord,
  AuthorityAssistantResponse,
  CivicIssue,
  DuplicateCandidateRecord,
  IssuePriority,
  RecurringIssueInsightRecord,
} from '../types/civic';

export default function AiInsightsDashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const { pushToast } = useToast();

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [analyses, setAnalyses] = useState<AiAnalysisRecord[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCandidateRecord[]>([]);
  const [priorityRecs, setPriorityRecs] = useState<AiPriorityRecommendationRecord[]>([]);
  const [recurringInsights, setRecurringInsights] = useState<RecurringIssueInsightRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [generatingBriefing, setGeneratingBriefing] = useState(false);
  const [liveReport, setLiveReport] = useState<AiInsightsReport | null>(null);

  // Authority AI Assistant State
  const [assistantQuestion, setAssistantQuestion] = useState('');
  const [askingAssistant, setAskingAssistant] = useState(false);
  const [assistantReply, setAssistantReply] = useState<AuthorityAssistantResponse | null>(null);
  const [assistantError, setAssistantError] = useState<string | null>(null);

  // Priority override state
  const [overrideTarget, setOverrideTarget] = useState<AiPriorityRecommendationRecord | null>(null);
  const [overridePriority, setOverridePriority] = useState<IssuePriority>('High');
  const [overrideReason, setOverrideReason] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [issueRes, aiCollections] = await Promise.all([
        fetchIssuesWithSource(),
        fetchAiConsoleCollections().catch(() => ({
          analyses: [],
          duplicates: [],
          priorityRecommendations: [],
          recurringInsights: [],
        })),
      ]);
      setIssues(issueRes.issues);
      setSource(issueRes.source);
      setAnalyses(aiCollections.analyses);
      setDuplicates(aiCollections.duplicates);
      setPriorityRecs(aiCollections.priorityRecommendations);
      setRecurringInsights(aiCollections.recurringInsights);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleGenerateAndPersistPatterns = async () => {
    if (issues.length === 0) return;
    setGeneratingBriefing(true);
    try {
      const report = await aiGenerateAuthorityInsights({
        issues,
        roleContext: profile?.role === 'admin' ? 'admin' : 'authority',
      });
      setLiveReport(report);

      // Persist top recurring patterns into Firestore recurring_issue_insights collection
      const saved: RecurringIssueInsightRecord[] = [];
      for (const pat of report.recurringPatterns.slice(0, 3)) {
        const matchingIds = issues
          .filter((i) => pat.supportingComplaintNumbers.includes(i.complaintNumber))
          .map((i) => i.id);
        const created = await authoritySaveRecurringInsight({
          areaReference: pat.affectedArea,
          category: pat.category,
          observation: `${pat.patternTitle}: ${pat.evidenceNote}`,
          supportingIssueIds: matchingIds,
          confidence: pat.confidence,
          dataPeriod: new Date().toISOString().slice(0, 7),
        });
        saved.push(created);
      }
      if (saved.length > 0) {
        setRecurringInsights((prev) => [...saved, ...prev]);
      }
      pushToast({ title: 'AI operational briefing generated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'AI briefing unavailable',
        message: err instanceof Error ? err.message : 'Check GEMINI_API_KEY configuration.',
        variant: 'error',
      });
    } finally {
      setGeneratingBriefing(false);
    }
  };

  const handleAskAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (assistantQuestion.trim().length < 4) return;
    setAskingAssistant(true);
    setAssistantError(null);
    try {
      const reply = await aiAskAuthorityAssistant(assistantQuestion);
      setAssistantReply(reply);
    } catch (err) {
      setAssistantError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setAskingAssistant(false);
    }
  };

  const handleSubmitPriorityReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTarget || !firebaseUser || !profile) return;
    setSavingOverride(true);
    try {
      const matchingIssue = issues.find((i) => i.id === overrideTarget.issueId);
      await authorityReviewPriorityRec({
        rec: overrideTarget,
        finalPriority: overridePriority,
        overrideReason:
          overrideReason.trim() ||
          `Authority officer set official priority to ${overridePriority}.`,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
        applyToIssue: Boolean(matchingIssue && !matchingIssue.isDemoSeed),
      });
      pushToast({ title: 'Official priority decision recorded', variant: 'success' });
      setOverrideTarget(null);
      setOverrideReason('');
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Could not save priority review',
        message: err instanceof Error ? err.message : 'Ensure authority role is active.',
        variant: 'error',
      });
    } finally {
      setSavingOverride(false);
    }
  };

  const handleDuplicateDecision = async (
    candidateId: string,
    decision: 'confirmed_duplicate' | 'dismissed'
  ) => {
    if (!firebaseUser) return;
    try {
      await authorityReviewDuplicateCandidate({
        candidateId,
        reviewStatus: decision,
        actorUid: firebaseUser.uid,
      });
      setDuplicates((prev) =>
        prev.map((d) => (d.id === candidateId ? { ...d, reviewStatus: decision } : d))
      );
      pushToast({ title: 'Duplicate candidate updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Update failed',
        message: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    }
  };

  const handleRecurringStatus = async (
    insightId: string,
    reviewStatus: 'acknowledged' | 'action_scheduled' | 'dismissed'
  ) => {
    if (!firebaseUser) return;
    try {
      await authorityUpdateRecurringInsightStatus({
        insightId,
        reviewStatus,
        actorUid: firebaseUser.uid,
      });
      setRecurringInsights((prev) =>
        prev.map((r) => (r.id === insightId ? { ...r, reviewStatus } : r))
      );
      pushToast({ title: `Insight marked ${reviewStatus.replace('_', ' ')}`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Status update failed',
        message: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    }
  };

  return (
    <DashboardLayout
      title="AI Insights & Authority Assistant"
      breadcrumb="CivicTrack / Authority / AI Intelligence"
      actions={
        <Link
          to="/map?mode=authority"
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[#F1F5F9] dark:hover:bg-[var(--color-hover-background)]"
        >
          Authority Map View
        </Link>
      }
    >
      <div className="space-y-6">
        <DataSourceNotice source={source} compact />

        {/* Governance Notice */}
        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-selection-border)] bg-[var(--color-selection-background)]/50 p-4 text-xs text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-emerald-950/30 dark:text-slate-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
          <p>
            <strong>Advisory Human-in-the-Loop Governance:</strong> Gemini AI provides category,
            duplicate, and priority recommendations solely as explainable decision support. Municipal
            officers retain full control over priority overrides, duplicate merging, and crew
            dispatches.
          </p>
        </div>

        {/* Authority AI Assistant */}
        <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Authority Operational AI Assistant
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Ask questions over your scoped CivicTrack complaint records (e.g., &ldquo;Which
                drainage complaints are critical or overdue?&rdquo;).
              </p>
            </div>
          </div>

          <form onSubmit={handleAskAssistant} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={assistantQuestion}
              onChange={(e) => setAssistantQuestion(e.target.value)}
              placeholder="Ask about recurring issues, unresolved critical reports, or ward patterns..."
              aria-label="Ask Authority AI Assistant"
              className="flex-1 rounded-lg border border-slate-300 bg-[var(--ct-canvas)] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:bg-white focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9] dark:focus:border-[var(--ct-accent)]"
            />
            <button
              type="submit"
              disabled={askingAssistant || assistantQuestion.trim().length < 4}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
            >
              {askingAssistant ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>{askingAssistant ? 'Querying Records...' : 'Ask Assistant'}</span>
            </button>
          </form>

          <div className="mt-2.5 flex flex-wrap gap-2">
            {[
              'Which complaints are Critical priority or overdue?',
              'Summarize recurring problems by ward this period.',
              'Which drainage or road issues have the highest citizen support?',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setAssistantQuestion(sample)}
                className="rounded-md border border-slate-200 bg-[var(--ct-canvas)] px-2.5 py-1 text-[11px] text-[#475569] hover:text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400 dark:hover:text-[#F1F5F9]"
              >
                {sample}
              </button>
            ))}
          </div>

          {assistantError && (
            <p className="mt-3 text-xs font-medium text-[#DC2626] dark:text-red-400">
              {assistantError}
            </p>
          )}

          {assistantReply && (
            <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
                <span>
                  Scope:{' '}
                  <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{assistantReply.scope}</strong>{' '}
                  · Source:{' '}
                  <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                    {assistantReply.dataSource}
                  </strong>
                </span>
                {assistantReply.insufficientData && (
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    Insufficient Matching Records
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                {assistantReply.answer}
              </p>
              {assistantReply.referencedComplaints.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                    Referenced Complaints
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {assistantReply.referencedComplaints.map((ref) => {
                      const match = issues.find((i) => i.complaintNumber === ref.complaintNumber);
                      return match ? (
                        <Link
                          key={ref.complaintNumber}
                          to={`/issues/${match.id}`}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-[var(--ct-accent)] dark:hover:bg-[var(--color-hover-background)]"
                        >
                          {ref.complaintNumber} ({ref.status})
                        </Link>
                      ) : (
                        <span
                          key={ref.complaintNumber}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-[#F1F5F9]"
                        >
                          {ref.complaintNumber}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
              <p className="text-[11px] text-[#475569] dark:text-slate-400">
                {assistantReply.advisoryNotice}
              </p>
            </div>
          )}
        </section>

        {/* Recurring Civic Problem Detection */}
        <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Recurring Civic Problem Alerts
                </h2>
                <p className="text-xs text-[#475569] dark:text-slate-400">
                  Detect repeated spatial or category clusters and log officer review status.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={generatingBriefing || issues.length === 0}
              onClick={handleGenerateAndPersistPatterns}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
            >
              {generatingBriefing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {generatingBriefing ? 'Scanning Clusters...' : 'Scan & Log Recurring Patterns'}
              </span>
            </button>
          </div>

          {liveReport && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 text-sm dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
              <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                {liveReport.executiveSummary}
              </p>
              <p className="mt-2 text-xs text-[#475569] dark:text-slate-400">
                {liveReport.explainabilityNotice}
              </p>
            </div>
          )}

          {loading ? (
            <div className="mt-4">
              <TableSkeleton rows={3} />
            </div>
          ) : recurringInsights.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Layers}
                title="No persisted recurring insights yet"
                description="Run a cluster scan above to synthesize active complaints into tracked recurring alerts."
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {recurringInsights.map((insight) => (
                <div
                  key={insight.id}
                  className="rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                      {insight.areaReference} · {insight.category}
                    </span>
                    <span className="font-mono text-xs text-[#475569] tabular-nums dark:text-slate-400">
                      {Math.round(insight.confidence * 100)}% confidence · Status:{' '}
                      <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                        {insight.reviewStatus}
                      </strong>
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                    {insight.observation}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleRecurringStatus(insight.id, 'acknowledged')}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-[#F1F5F9] dark:hover:bg-[var(--color-hover-background)]"
                    >
                      Acknowledge
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecurringStatus(insight.id, 'action_scheduled')}
                      className="rounded-md bg-[var(--ct-brand)] px-2.5 py-1 text-xs font-medium text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                    >
                      Schedule Crew Action
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecurringStatus(insight.id, 'dismissed')}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#DC2626] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-400 dark:hover:text-red-400"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Priority Recommendations Review & Override */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              AI Priority Recommendations & Human Override
            </h2>
            <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
              Compare AI urgency proposals against official priority and record an override reason.
            </p>

            {priorityRecs.length === 0 ? (
              <p className="mt-4 text-xs text-[#475569] dark:text-slate-400">
                No AI priority recommendations stored yet. Submissions analyzed by Gemini appear here.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {priorityRecs.slice(0, 12).map((rec) => {
                  const issue = issues.find((i) => i.id === rec.issueId);
                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          to={`/issues/${rec.issueId}`}
                          className="font-mono font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                        >
                          {issue?.complaintNumber || rec.issueId}
                        </Link>
                        <div className="flex items-center gap-2">
                          <PriorityIndicator priority={rec.recommendedPriority} />
                          <span className="font-mono text-[#475569] dark:text-slate-400">
                            ({Math.round(rec.confidence * 100)}%)
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                        {rec.explanation}
                      </p>
                      {rec.finalPriority ? (
                        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Official decision: {rec.finalPriority} — {rec.overrideReason}
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setOverrideTarget(rec);
                            setOverridePriority(rec.recommendedPriority);
                          }}
                          className="mt-2.5 rounded-md border border-[var(--color-selection-border)] bg-white px-3 py-1 text-xs font-semibold text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)] dark:text-[var(--ct-accent)] dark:hover:bg-[var(--color-hover-background)]"
                        >
                          Review / Override Priority
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Duplicate Candidates & Triage Log */}
          <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Flagged Duplicate Candidates ({duplicates.length})
            </h2>
            <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
              Confirm or dismiss potential duplicate complaints surfaced by hybrid geospatial + AI
              screening.
            </p>

            {duplicates.length === 0 ? (
              <p className="mt-4 text-xs text-[#475569] dark:text-slate-400">
                No duplicate candidates flagged yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {duplicates.slice(0, 12).map((dup) => (
                  <div
                    key={dup.id}
                    className="rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Matches{' '}
                        <Link
                          to={`/issues/${dup.candidateIssueId}`}
                          className="text-[var(--ct-accent)] underline dark:text-[var(--ct-accent)]"
                        >
                          {dup.candidateComplaintNumber}
                        </Link>
                      </span>
                      <span className="font-mono text-[#475569] dark:text-slate-400">
                        {Math.round(dup.similarityScore * 100)}% · {dup.geographicDistanceMeters}m
                      </span>
                    </div>
                    <p className="mt-1.5 text-[#475569] dark:text-slate-400">{dup.explanation}</p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Status: {dup.reviewStatus}
                      </span>
                      {dup.reviewStatus === 'pending_review' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDuplicateDecision(dup.id, 'confirmed_duplicate')}
                            className="rounded bg-[var(--ct-brand)] px-2.5 py-1 font-semibold text-white dark:bg-[var(--ct-brand)]"
                          >
                            Confirm Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateDecision(dup.id, 'dismissed')}
                            className="rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-400"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {analyses.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-4 dark:border-[var(--ct-border)]">
                <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Recent AI Triage Runs ({analyses.length})
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-[#475569] dark:text-slate-400">
                  {analyses.slice(0, 5).map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono">
                        {a.inputReference} · {a.recommendedCategory || a.analysisType}
                      </span>
                      <span className="font-mono tabular-nums">
                        {Math.round(a.confidence * 100)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Override Modal */}
        {overrideTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 dark:bg-black/70"
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSubmitPriorityReview}
              className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Review & Override AI Priority
                </h3>
              </div>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                AI recommended{' '}
                <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                  {overrideTarget.recommendedPriority}
                </strong>
                : {overrideTarget.explanation}
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Official Priority Decision
                </label>
                <select
                  value={overridePriority}
                  onChange={(e) => setOverridePriority(e.target.value as IssuePriority)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9]"
                >
                  {ISSUE_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Reason / Inspection Note
                </label>
                <textarea
                  rows={3}
                  required
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Document why you accepted or adjusted the AI urgency recommendation..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOverrideTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:text-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOverride}
                  className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white dark:bg-[var(--ct-brand)]"
                >
                  {savingOverride ? 'Saving...' : 'Confirm Official Decision'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
