import { auth } from '../lib/firebase';
import type {
  AiCategorySuggestion,
  AiInsightsReport,
  AiTriageAnalysis,
  IssueCategory,
  CivicIssue,
} from '../types/civic';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in to use this service.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

export async function checkBackendHealth(): Promise<{
  status: string;
  firebaseProjectId: string | null;
  geminiConfigured: boolean;
}> {
  const res = await fetch('/api/health');
  return parseJsonResponse(res);
}

export async function uploadIssueImage(file: File): Promise<{
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}> {
  const headers = await getAuthHeaders();
  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch('/api/uploads/image', {
    method: 'POST',
    headers,
    body: formData,
  });
  return parseJsonResponse(res);
}

export async function aiCategorizeIssue(params: {
  title: string;
  description: string;
  categories: IssueCategory[];
}): Promise<AiCategorySuggestion> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/categorize', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: params.title,
      description: params.description,
      categories: params.categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
      })),
    }),
  });
  return parseJsonResponse(res);
}

export async function aiAnalyzeIssue(params: {
  title: string;
  description: string;
  locationAddress: string;
  categories: IssueCategory[];
  existingIssues: CivicIssue[];
}): Promise<AiTriageAnalysis> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: params.title,
      description: params.description,
      locationAddress: params.locationAddress,
      categories: params.categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
      })),
      existingIssues: params.existingIssues.slice(0, 25).map((i) => ({
        id: i.id,
        complaintNumber: i.complaintNumber,
        title: i.title,
        description: i.description,
        categoryName: i.categoryName,
        areaWard: i.areaWard,
        status: i.status,
      })),
    }),
  });
  return parseJsonResponse(res);
}

export async function aiGenerateAuthorityInsights(params: {
  issues: CivicIssue[];
  roleContext: 'authority' | 'admin';
}): Promise<AiInsightsReport> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/insights', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      roleContext: params.roleContext,
      issues: params.issues.slice(0, 40).map((i) => ({
        id: i.id,
        complaintNumber: i.complaintNumber,
        title: i.title,
        description: i.description,
        categoryName: i.categoryName,
        areaWard: i.areaWard,
        status: i.status,
      })),
    }),
  });
  return parseJsonResponse(res);
}
