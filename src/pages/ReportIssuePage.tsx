import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Cpu,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CivicMap } from '../components/CivicMap';
import { FormField } from '../components/UiPrimitives';
import { PriorityIndicator } from '../components/StatusAndPriority';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { aiAnalyzeIssue, uploadIssueImage } from '../services/apiClient';
import {
  createCivicIssue,
  fetchCategories,
  fetchIssuesWithSource,
} from '../services/civicService';
import {
  DEFAULT_CATEGORIES,
  ISSUE_PRIORITIES,
  validateReportStep,
} from '../utils/civicLogic';
import type {
  AiTriageAnalysis,
  CivicIssue,
  IssueCategory,
  IssuePriority,
} from '../types/civic';

const STEPS = [
  { id: 1 as const, label: 'Issue Info' },
  { id: 2 as const, label: 'Category & Details' },
  { id: 3 as const, label: 'Photographs' },
  { id: 4 as const, label: 'Location Map' },
  { id: 5 as const, label: 'Review & Submit' },
];

export default function ReportIssuePage() {
  const { firebaseUser, profile } = useAuth();
  const { pushToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [existingIssues, setExistingIssues] = useState<CivicIssue[]>([]);

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<IssuePriority>('Medium');
  const [categoryId, setCategoryId] = useState(DEFAULT_CATEGORIES[0].id);
  const [description, setDescription] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const [locationAddress, setLocationAddress] = useState('');
  const [areaWard, setAreaWard] = useState('Ward 3 — Central');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>({
    lat: 37.777,
    lng: -122.418,
  });

  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiTriageAnalysis | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<{
    id: string;
    complaintNumber: string;
  } | null>(null);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchIssuesWithSource()]).then(([cats, res]) => {
      setCategories(cats);
      if (cats.length > 0) setCategoryId(cats[0].id);
      setExistingIssues(res.issues);
    });
  }, []);

  const currentDraft = {
    title,
    priority,
    categoryId,
    description,
    locationAddress,
    areaWard,
    latitude: coords?.lat ?? null,
    longitude: coords?.lng ?? null,
  };

  const handleNextStep = () => {
    const check = validateReportStep(step, currentDraft);
    if (!check.valid) {
      setStepErrors(check.errors);
      return;
    }
    setStepErrors({});
    setStep((prev) => Math.min(5, prev + 1) as 1 | 2 | 3 | 4 | 5);
  };

  const handleRunAiAnalysis = async () => {
    if (!firebaseUser) {
      pushToast({
        title: 'Sign in required for AI triage',
        message: 'Sign in to run server-side Gemini analysis on your draft.',
        variant: 'info',
      });
      return;
    }
    if (title.trim().length < 3 || description.trim().length < 8) {
      setAiError('Enter a clear title and description before requesting AI triage.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await aiAnalyzeIssue({
        title,
        description,
        locationAddress,
        categories,
        existingIssues,
      });
      setAiResult(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI analysis unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!firebaseUser) {
      pushToast({ title: 'Please sign in before uploading photographs', variant: 'info' });
      return;
    }
    if (imageUrls.length >= 5) {
      pushToast({ title: 'Maximum of 5 photographs per report', variant: 'info' });
      return;
    }

    setUploadProgress(25);
    try {
      setUploadProgress(65);
      const uploaded = await uploadIssueImage(file);
      setUploadProgress(100);
      setImageUrls((prev) => [...prev, uploaded.url]);
      pushToast({ title: 'Photograph uploaded and verified', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Upload rejected',
        message: err instanceof Error ? err.message : 'Use JPEG, PNG, or WebP under 5 MB.',
        variant: 'error',
      });
    } finally {
      setTimeout(() => setUploadProgress(null), 400);
      e.target.value = '';
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      pushToast({ title: 'Geolocation not supported in this browser', variant: 'error' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        pushToast({ title: 'GPS coordinates captured', variant: 'success' });
      },
      () => {
        pushToast({
          title: 'Location permission denied',
          message: 'Click directly on the interactive map to place your pin manually.',
          variant: 'info',
        });
      }
    );
  };

  const handleSubmit = async () => {
    const check = validateReportStep(5, currentDraft);
    if (!check.valid) {
      setStepErrors(check.errors);
      return;
    }
    if (!firebaseUser || !profile) {
      pushToast({ title: 'Sign in required to submit report', variant: 'error' });
      return;
    }
    if (!firebaseUser.emailVerified) {
      pushToast({
        title: 'Email verification required',
        message: 'Verify your email in Profile Settings before submitting.',
        variant: 'error',
      });
      return;
    }
    if (!coords) return;

    setSubmitting(true);
    try {
      const cat = categories.find((c) => c.id === categoryId) ?? categories[0];
      const created = await createCivicIssue({
        title,
        description,
        categoryId: cat.id,
        categoryName: cat.name,
        citizenId: firebaseUser.uid,
        citizenName: profile.fullName,
        latitude: coords.lat,
        longitude: coords.lng,
        locationAddress,
        areaWard,
        priority,
        imageUrls,
        aiExplainabilitySummary: aiResult
          ? `${aiResult.summaryAnalysis} (AI suggested ${aiResult.suggestedCategoryName}, ${aiResult.recommendedPriority} severity)`
          : undefined,
      });
      setSubmittedRecord(created);
      pushToast({
        title: `Report ${created.complaintNumber} submitted`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Submission failed',
        message: err instanceof Error ? err.message : 'Unable to save complaint.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCategoryName =
    categories.find((c) => c.id === categoryId)?.name ?? 'Selected Category';

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
            Report a Public Issue
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Provide clear infrastructure details, photos, and map coordinates so municipal crews can
            dispatch accurately.
          </p>
        </div>

        {!firebaseUser && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>
              You are previewing the intake workflow. Sign in with a verified account to upload
              photos, run Gemini AI triage, and submit your report.
            </span>
            <Link
              to="/login?redirect=/report"
              className="rounded-lg bg-[#14532D] px-3.5 py-1.5 font-semibold text-white"
            >
              Sign In
            </Link>
          </div>
        )}

        {submittedRecord ? (
          <section className="mt-6 rounded-xl border border-emerald-200 bg-white p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#10B981]" />
            <p className="mt-3 font-mono text-sm font-semibold text-[#14532D]">
              {submittedRecord.complaintNumber}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#111827]">
              Civic complaint registered
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
              Your issue has been logged in Firestore and queued for municipal review. Track every
              status milestone from your dashboard.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={`/issues/${submittedRecord.id}`}
                className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]"
              >
                View Issue Tracking Page
              </Link>
              <Link
                to="/dashboard"
                className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-slate-50"
              >
                Go to Citizen Dashboard
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Step Progress Indicator */}
            <nav aria-label="Reporting progress" className="mt-6 grid grid-cols-5 gap-2">
              {STEPS.map((s) => {
                const active = s.id === step;
                const completed = s.id < step;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (s.id < step) setStep(s.id);
                    }}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-[#14532D] bg-[#14532D] text-white'
                        : completed
                        ? 'border-emerald-200 bg-emerald-50 text-[#14532D]'
                        : 'border-slate-200 bg-white text-[#64748B]'
                    }`}
                  >
                    <span className="block font-mono text-[11px] opacity-80">0{s.id}</span>
                    <span className="hidden truncate font-medium sm:block">{s.label}</span>
                  </button>
                );
              })}
            </nav>

            <section className="mt-6 rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
              {step === 1 && (
                <div className="space-y-5">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Step 1: Issue Information
                  </h2>
                  <FormField
                    label="Issue Title"
                    htmlFor="report-title"
                    required
                    error={stepErrors.title}
                    hint="Keep it specific, e.g. 'Deep pothole near Elm & 4th northbound bus stop'"
                  >
                    <input
                      id="report-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Summarize the civic infrastructure problem"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
                    />
                  </FormField>

                  <FormField label="Citizen Priority Assessment" required error={stepErrors.priority}>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {ISSUE_PRIORITIES.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setPriority(lvl)}
                          className={`flex min-h-[44px] items-center justify-center rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                            priority === lvl
                              ? 'border-[#14532D] bg-emerald-50 text-[#14532D]'
                              : 'border-slate-200 bg-white text-[#64748B] hover:bg-slate-50'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </FormField>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Step 2: Category & Description
                  </h2>

                  <FormField label="Infrastructure Category" htmlFor="report-category" required error={stepErrors.categoryId}>
                    <select
                      id="report-category"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField
                    label="Detailed Description"
                    htmlFor="report-desc"
                    required
                    error={stepErrors.description}
                    hint="Include approximate size, safety impact, and how long the issue has persisted."
                  >
                    <textarea
                      id="report-desc"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what you observed and any hazard to pedestrians, cyclists, or traffic..."
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
                    />
                  </FormField>

                  {/* Explainable Gemini AI Triage Panel */}
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Cpu className="h-4 w-4 text-[#14532D]" />
                        <span className="text-sm font-semibold text-[#111827]">
                          AI Triage Assistant (Explainable)
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={handleRunAiAnalysis}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#14532D] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-emerald-50 disabled:opacity-50"
                      >
                        {aiLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{aiLoading ? 'Analyzing...' : 'Analyze Description & Check Duplicates'}</span>
                      </button>
                    </div>

                    {aiError && (
                      <p className="mt-3 text-xs text-[#DC2626]">{aiError}</p>
                    )}

                    {aiResult && (
                      <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[#64748B]">
                            Suggested Category:{' '}
                            <strong className="text-[#111827]">
                              {aiResult.suggestedCategoryName}
                            </strong>{' '}
                            · Priority:{' '}
                            <strong className="text-[#111827]">{aiResult.recommendedPriority}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const match = categories.find(
                                (c) =>
                                  c.id === aiResult.suggestedCategoryId ||
                                  c.name.toLowerCase() ===
                                    aiResult.suggestedCategoryName.toLowerCase()
                              );
                              if (match) setCategoryId(match.id);
                              setPriority(aiResult.recommendedPriority);
                              pushToast({
                                title: 'Applied AI recommendation',
                                variant: 'success',
                              });
                            }}
                            className="rounded-md bg-[#14532D] px-3 py-1 font-medium text-white"
                          >
                            Apply Recommendations
                          </button>
                        </div>
                        <p className="text-[#111827]">{aiResult.summaryAnalysis}</p>
                        <p className="text-[#64748B]">
                          <strong>Severity rationale:</strong> {aiResult.severityRationale}
                        </p>

                        {aiResult.potentialDuplicates.length > 0 && (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                            <p className="flex items-center gap-1.5 font-semibold text-amber-900">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Potential Similar Active Reports
                            </p>
                            <ul className="mt-1.5 space-y-1 text-amber-900">
                              {aiResult.potentialDuplicates.map((dup) => (
                                <li key={dup.id}>
                                  <Link
                                    to={`/issues/${dup.id}`}
                                    className="font-mono font-semibold underline"
                                  >
                                    {dup.complaintNumber}
                                  </Link>{' '}
                                  — {dup.title} ({dup.similarityReason})
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <p className="text-[11px] text-[#64748B]">
                          {aiResult.explainabilityNotice}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Step 3: Upload Photographs
                  </h2>
                  <p className="text-sm text-[#64748B]">
                    Attach up to 5 JPEG, PNG, or WebP photographs (max 5 MB each). Images are
                    validated on the server before storage.
                  </p>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] px-6 py-10 text-center transition-colors hover:border-[#14532D]">
                    <ImagePlus className="h-7 w-7 text-[#14532D]" />
                    <span className="mt-2 text-sm font-semibold text-[#111827]">
                      Select image from device
                    </span>
                    <span className="mt-1 text-xs text-[#64748B]">
                      JPEG, PNG, or WebP up to 5 MB
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>

                  {uploadProgress !== null && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-[#64748B]">
                        <span>Validating & uploading photograph...</span>
                        <span className="font-mono">{uploadProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-[#10B981] transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {imageUrls.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      {imageUrls.map((url, idx) => (
                        <div
                          key={url}
                          className="relative overflow-hidden rounded-lg border border-slate-200"
                        >
                          <img
                            src={url}
                            alt={`Uploaded issue preview ${idx + 1}`}
                            className="h-36 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setImageUrls((prev) => prev.filter((item) => item !== url))
                            }
                            aria-label={`Remove photograph ${idx + 1}`}
                            className="absolute right-2 top-2 rounded-md bg-white/90 p-1.5 text-[#DC2626] shadow-sm hover:bg-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {step === 4 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-lg font-semibold text-[#111827]">
                      Step 4: Select Location
                    </h2>
                    <button
                      type="button"
                      onClick={handleUseGps}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                    >
                      <Compass className="h-4 w-4 text-[#14532D]" />
                      Use Current GPS Location
                    </button>
                  </div>

                  <CivicMap
                    pickerMode
                    pickedCoords={coords}
                    onPickCoords={setCoords}
                    heightClass="h-[320px]"
                  />

                  {stepErrors.coordinates && (
                    <p className="text-xs font-medium text-[#DC2626]">{stepErrors.coordinates}</p>
                  )}

                  {coords && (
                    <p className="font-mono text-xs text-[#64748B] tabular-nums">
                      Selected pin: {coords.lat}, {coords.lng}
                    </p>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      label="Street Address / Landmark"
                      htmlFor="report-address"
                      required
                      error={stepErrors.locationAddress}
                    >
                      <input
                        id="report-address"
                        type="text"
                        value={locationAddress}
                        onChange={(e) => setLocationAddress(e.target.value)}
                        placeholder="e.g. 412 Oakridge Blvd near Elm St"
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
                      />
                    </FormField>

                    <FormField
                      label="District / Ward"
                      htmlFor="report-ward"
                      required
                      error={stepErrors.areaWard}
                    >
                      <select
                        id="report-ward"
                        value={areaWard}
                        onChange={(e) => setAreaWard(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
                      >
                        <option value="Ward 1 — Downtown">Ward 1 — Downtown</option>
                        <option value="Ward 2 — Harbor">Ward 2 — Harbor</option>
                        <option value="Ward 3 — Central">Ward 3 — Central</option>
                        <option value="Ward 4 — South">Ward 4 — South</option>
                        <option value="Ward 5 — Westside">Ward 5 — Westside</option>
                      </select>
                    </FormField>
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-5">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Step 5: Review & Submit
                  </h2>

                  <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 text-sm">
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#64748B]">Title</dt>
                      <dd className="font-semibold text-[#111827]">{title}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#64748B]">Category & Priority</dt>
                      <dd className="flex items-center gap-2 font-medium text-[#111827]">
                        <span>{selectedCategoryName}</span>
                        <span aria-hidden="true">·</span>
                        <PriorityIndicator priority={priority} />
                      </dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#64748B]">Location</dt>
                      <dd className="text-right text-[#111827]">
                        {locationAddress} ({areaWard})
                      </dd>
                    </div>
                    <div className="py-3">
                      <dt className="text-[#64748B]">Description</dt>
                      <dd className="mt-1 text-[#111827]">{description}</dd>
                    </div>
                    <div className="flex justify-between py-3">
                      <dt className="text-[#64748B]">Photographs Attached</dt>
                      <dd className="font-mono text-[#111827]">{imageUrls.length}</dd>
                    </div>
                  </dl>
                </div>
              )}

              <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3 | 4 | 5)}
                  className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-slate-50 disabled:opacity-40"
                >
                  Previous
                </button>

                {step < 5 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="min-h-[42px] rounded-lg bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
                  >
                    Continue
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting || !firebaseUser}
                    onClick={handleSubmit}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#14532D] px-6 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{submitting ? 'Submitting Report...' : 'Submit Official Report'}</span>
                  </button>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
