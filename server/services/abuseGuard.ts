export type AbuseRiskLevel = 'low' | 'medium' | 'high';

export interface AbuseAssessment {
  riskLevel: AbuseRiskLevel;
  score: number;
  signals: string[];
  requiresHumanReview: boolean;
}

const recentSubmissionsByUid = new Map<string, Array<{ fingerprint: string; ts: number }>>();
const BURST_WINDOW_MS = 10 * 60 * 1000;

function normalizeFingerprint(title: string, description: string): string {
  return `${title.trim().toLowerCase()}|${description.trim().toLowerCase().slice(0, 180)}`;
}

/**
 * Evaluates explainable spam/abuse signals without auto-rejecting genuine civic reports.
 */
export function evaluateIssueAbuseRisk(params: {
  title: string;
  description: string;
  uid?: string;
}): AbuseAssessment {
  const signals: string[] = [];
  let score = 0;

  const combined = `${params.title} ${params.description}`;
  const urlMatches = combined.match(/https?:\/\/\S+/gi) ?? [];
  if (urlMatches.length >= 2) {
    score += 35;
    signals.push('multiple_external_links');
  }

  if (/(.)\1{9,}/.test(combined)) {
    score += 25;
    signals.push('repeated_character_spam');
  }

  const words = combined.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length >= 8) {
    const uniqueRatio = new Set(words).size / words.length;
    if (uniqueRatio < 0.3) {
      score += 30;
      signals.push('low_vocabulary_diversity');
    }
  }

  if (params.uid) {
    const now = Date.now();
    const fp = normalizeFingerprint(params.title, params.description);
    const history = (recentSubmissionsByUid.get(params.uid) ?? []).filter(
      (entry) => now - entry.ts < BURST_WINDOW_MS
    );
    const duplicateCount = history.filter((entry) => entry.fingerprint === fp).length;
    if (duplicateCount >= 2) {
      score += 40;
      signals.push('repeated_identical_submission');
    }
    history.push({ fingerprint: fp, ts: now });
    recentSubmissionsByUid.set(params.uid, history.slice(-20));
  }

  const boundedScore = Math.min(100, score);
  const riskLevel: AbuseRiskLevel =
    boundedScore >= 60 ? 'high' : boundedScore >= 30 ? 'medium' : 'low';

  return {
    riskLevel,
    score: boundedScore,
    signals,
    requiresHumanReview: riskLevel !== 'low',
  };
}
