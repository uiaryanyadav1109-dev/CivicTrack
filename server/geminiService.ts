import { GoogleGenAI } from '@google/genai';
import { sanitizePlainText } from './validation';

const MODEL_ID = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiConfigError(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to enable AI civic analysis.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export class GeminiConfigError extends Error {
  statusCode = 503;
}

export interface CategoryOption {
  id: string;
  name: string;
  description?: string;
}

export interface ExistingIssueCandidate {
  id: string;
  complaintNumber: string;
  title: string;
  description: string;
  categoryName: string;
  areaWard: string;
  status: string;
}

export async function categorizeIssueWithAI(params: {
  title: string;
  description: string;
  categories: CategoryOption[];
}) {
  const ai = getAiClient();
  const title = sanitizePlainText(params.title, 200);
  const description = sanitizePlainText(params.description, 3000);
  const catList = params.categories
    .slice(0, 20)
    .map((c) => `- ${c.id}: ${c.name} (${sanitizePlainText(c.description ?? '', 120)})`)
    .join('\n');

  const prompt = [
    'Classify this public infrastructure complaint into the single best matching municipal category.',
    'Provide a transparent, explainable rationale citing specific cues from the citizen report.',
    '',
    `Available Categories:\n${catList}`,
    '',
    `Report Title: ${title}`,
    `Report Description: ${description}`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL_ID,
    input: prompt,
    system_instruction:
      'You are an assistant for municipal 311 intake triage. Always provide concise, explainable recommendations. Never fabricate facts.',
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          suggestedCategoryId: { type: 'string' },
          suggestedCategoryName: { type: 'string' },
          confidencePercent: { type: 'integer' },
          rationale: { type: 'string' },
        },
        required: ['suggestedCategoryId', 'suggestedCategoryName', 'confidencePercent', 'rationale'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
  return {
    ...parsed,
    advisoryNotice:
      'AI recommendation only. Citizens and municipal officers retain final authority over issue categorization.',
  };
}

export async function analyzeIssueWithAI(params: {
  title: string;
  description: string;
  locationAddress: string;
  categories: CategoryOption[];
  existingIssues: ExistingIssueCandidate[];
}) {
  const ai = getAiClient();
  const title = sanitizePlainText(params.title, 200);
  const description = sanitizePlainText(params.description, 3000);
  const locationAddress = sanitizePlainText(params.locationAddress, 300);

  const catList = params.categories
    .slice(0, 20)
    .map((c) => `- ${c.id}: ${c.name}`)
    .join('\n');

  const candidateList = params.existingIssues
    .slice(0, 25)
    .map(
      (i) =>
        `[${i.id} | ${i.complaintNumber}] ${sanitizePlainText(i.title, 120)} (${i.categoryName}, ${i.areaWard}, ${i.status}): ${sanitizePlainText(i.description, 200)}`
    )
    .join('\n');

  const prompt = [
    'Analyze this civic infrastructure report for municipal triage:',
    '1. Suggest the best category from the list.',
    '2. Recommend a severity/priority level (Low, Medium, High, or Critical) with explicit safety/impact reasoning.',
    '3. Summarize the core engineering/service issue in 2 concise sentences.',
    '4. Identify up to 3 potentially similar existing issues from the candidate list (or empty array if none closely match).',
    '5. Suggest practical next verification steps for municipal dispatchers.',
    '',
    `Categories:\n${catList}`,
    '',
    `Report Title: ${title}`,
    `Location: ${locationAddress || 'Not specified'}`,
    `Description: ${description}`,
    '',
    `Existing Active Reports:\n${candidateList || 'None provided'}`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL_ID,
    input: prompt,
    system_instruction:
      'You are an explainable civic triage advisor for CivicTrack. Your output assists citizens and municipal staff without replacing official human decisions.',
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          suggestedCategoryId: { type: 'string' },
          suggestedCategoryName: { type: 'string' },
          recommendedPriority: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'] },
          severityRationale: { type: 'string' },
          summaryAnalysis: { type: 'string' },
          recommendedDepartment: { type: 'string' },
          suggestedActions: { type: 'array', items: { type: 'string' } },
          potentialDuplicates: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                complaintNumber: { type: 'string' },
                title: { type: 'string' },
                similarityReason: { type: 'string' },
              },
              required: ['id', 'complaintNumber', 'title', 'similarityReason'],
            },
          },
        },
        required: [
          'suggestedCategoryId',
          'suggestedCategoryName',
          'recommendedPriority',
          'severityRationale',
          'summaryAnalysis',
          'recommendedDepartment',
          'suggestedActions',
          'potentialDuplicates',
        ],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
  return {
    ...parsed,
    explainabilityNotice:
      'Advisory AI assessment generated from citizen text. Official priority, assignment, and resolution decisions require municipal officer review.',
  };
}

export async function generateAuthorityInsightsWithAI(params: {
  issues: ExistingIssueCandidate[];
  roleContext: 'authority' | 'admin';
}) {
  const ai = getAiClient();
  const digest = params.issues
    .slice(0, 40)
    .map(
      (i) =>
        `${i.complaintNumber} | ${i.categoryName} | ${i.areaWard} | ${i.status} | ${sanitizePlainText(i.title, 100)}`
    )
    .join('\n');

  const prompt = [
    `Generate an operational municipal briefing for a CivicTrack ${params.roleContext} dashboard.`,
    'Summarize recurring civic problem clusters, identify geographic/category bottlenecks, and list concrete, explainable action recommendations.',
    'Do NOT invent statistics beyond the provided records.',
    '',
    `Current Complaint Digest (${params.issues.length} records):\n${digest || 'No issues available.'}`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL_ID,
    input: prompt,
    system_instruction:
      'You are an operations analyst for municipal public works. Base every insight strictly on the provided complaints.',
    generation_config: { thinking_level: 'medium' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          executiveSummary: { type: 'string' },
          recurringPatterns: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                patternTitle: { type: 'string' },
                affectedArea: { type: 'string' },
                evidenceNote: { type: 'string' },
              },
              required: ['patternTitle', 'affectedArea', 'evidenceNote'],
            },
          },
          actionableRecommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                actionTitle: { type: 'string' },
                targetDepartment: { type: 'string' },
                rationale: { type: 'string' },
              },
              required: ['actionTitle', 'targetDepartment', 'rationale'],
            },
          },
        },
        required: ['executiveSummary', 'recurringPatterns', 'actionableRecommendations'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
  return {
    ...parsed,
    explainabilityNotice:
      'AI-generated operational synthesis for advisory planning. All dispatches and policy changes remain under official authority control.',
  };
}
