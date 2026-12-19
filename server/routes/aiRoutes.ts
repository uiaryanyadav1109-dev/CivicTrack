import { Router } from 'express';
import type express from 'express';
import {
  requireAuth,
  requireVerifiedEmail,
  type AuthenticatedRequest,
} from '../authMiddleware';
import {
  fetchIssuesFromFirestoreRest,
  resolveActorRoleFromToken,
} from '../firestorePublicReader';
import {
  analyzeIssueWithAI,
  answerCivicKnowledgeWithAI,
  askAuthorityAssistantWithAI,
  assistComplaintWritingWithAI,
  categorizeIssueWithAI,
  GeminiConfigError,
  GeminiUpstreamError,
  generateAuthorityInsightsWithAI,
  recommendPriorityWithAI,
  summarizeIssueWithAI,
  type CategoryOption,
  type ExistingIssueCandidate,
} from '../geminiService';
import { requireActiveAccount } from '../middleware/accountGuard';
import { aiRateLimiter } from '../middleware/rateLimiters';
import {
  fetchGeniffyBriefing,
  isGeniffyConfigured,
  recordGeniffyInteraction,
} from '../services/geniffyService';
import { sanitizeInternalErrorMessage, sanitizePlainText } from '../validation';

export function handleAiError(res: express.Response, error: unknown) {
  if (error instanceof GeminiConfigError || error instanceof GeminiUpstreamError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  const msg = error instanceof Error ? error.message : 'Gemini AI request failed.';
  const status = msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') ? 502 : 500;
  res.status(status).json({
    error:
      status === 502
        ? 'Upstream AI authentication failed on server.'
        : sanitizeInternalErrorMessage(error, 'Gemini AI request failed.', process.env.NODE_ENV),
  });
}

export function createAiRouter(): Router {
  const router = Router();

  router.post(
    '/ai/categorize',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const title = sanitizePlainText(req.body?.title, 200);
        const description = sanitizePlainText(req.body?.description, 3000);
        const categories = Array.isArray(req.body?.categories)
          ? (req.body.categories as CategoryOption[])
          : [];

        if (title.length < 3 || description.length < 8) {
          res.status(400).json({
            error:
              'Provide at least a 3-character title and 8-character description for AI categorization.',
          });
          return;
        }

        const result = await categorizeIssueWithAI({ title, description, categories });
        res.json(result);
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  router.post(
    '/ai/analyze',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const title = sanitizePlainText(req.body?.title, 200);
        const description = sanitizePlainText(req.body?.description, 3000);
        const locationAddress = sanitizePlainText(req.body?.locationAddress, 300);
        const latitude = typeof req.body?.latitude === 'number' ? req.body.latitude : null;
        const longitude = typeof req.body?.longitude === 'number' ? req.body.longitude : null;
        const selectedCategoryId = sanitizePlainText(req.body?.selectedCategoryId, 128) || undefined;
        const categories = Array.isArray(req.body?.categories)
          ? (req.body.categories as CategoryOption[])
          : [];
        let existingIssues = Array.isArray(req.body?.existingIssues)
          ? (req.body.existingIssues as ExistingIssueCandidate[])
          : [];

        if (title.length < 3 || description.length < 8) {
          res.status(400).json({
            error: 'Provide a descriptive title and issue details before running AI analysis.',
          });
          return;
        }

        if (existingIssues.length === 0) {
          const fetched = await fetchIssuesFromFirestoreRest();
          existingIssues = fetched.issues.map((i) => ({
            id: i.id,
            complaintNumber: i.complaintNumber,
            title: i.title,
            description: i.description,
            categoryId: i.categoryId,
            categoryName: i.categoryName,
            areaWard: i.areaWard,
            status: i.status,
            latitude: i.latitude,
            longitude: i.longitude,
          }));
        }

        const result = await analyzeIssueWithAI({
          title,
          description,
          locationAddress,
          latitude,
          longitude,
          selectedCategoryId,
          categories,
          existingIssues,
        });
        if (isGeniffyConfigured()) {
          void recordGeniffyInteraction(
            `citizen_${req.authUser!.uid}`,
            `Report triage: category=${result.suggestedCategoryName}, priority=${result.recommendedPriority}`
          );
        }
        res.json(result);
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  router.post(
    '/ai/similar',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const title = sanitizePlainText(req.body?.title, 200);
        const description = sanitizePlainText(req.body?.description, 3000);
        const latitude = typeof req.body?.latitude === 'number' ? req.body.latitude : null;
        const longitude = typeof req.body?.longitude === 'number' ? req.body.longitude : null;
        const selectedCategoryId = sanitizePlainText(req.body?.selectedCategoryId, 128) || undefined;
        let existingIssues = Array.isArray(req.body?.existingIssues)
          ? (req.body.existingIssues as ExistingIssueCandidate[])
          : [];
        const categories = Array.isArray(req.body?.categories)
          ? (req.body.categories as CategoryOption[])
          : [];

        if (title.length < 3) {
          res.status(400).json({ error: 'Title is required to detect similar issues.' });
          return;
        }

        if (existingIssues.length === 0) {
          const fetched = await fetchIssuesFromFirestoreRest();
          existingIssues = fetched.issues.map((i) => ({
            id: i.id,
            complaintNumber: i.complaintNumber,
            title: i.title,
            description: i.description,
            categoryId: i.categoryId,
            categoryName: i.categoryName,
            areaWard: i.areaWard,
            status: i.status,
            latitude: i.latitude,
            longitude: i.longitude,
          }));
        }

        const analysis = await analyzeIssueWithAI({
          title,
          description: description || title,
          locationAddress: '',
          latitude,
          longitude,
          selectedCategoryId,
          categories,
          existingIssues,
        });

        res.json({
          potentialDuplicates: analysis.potentialDuplicates ?? [],
          explainabilityNotice: analysis.explainabilityNotice,
        });
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  router.post(
    '/ai/priority',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const title = sanitizePlainText(req.body?.title, 200);
        const description = sanitizePlainText(req.body?.description, 2500);
        const categoryName = sanitizePlainText(req.body?.categoryName, 80) || 'General';
        const locationAddress = sanitizePlainText(req.body?.locationAddress, 240);

        if (title.length < 3 || description.length < 8) {
          res.status(400).json({ error: 'Title and description are required to recommend priority.' });
          return;
        }

        const result = await recommendPriorityWithAI({
          title,
          description,
          categoryName,
          locationAddress,
        });
        res.json(result);
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  router.post(
    '/ai/summarize',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const complaintNumber = sanitizePlainText(req.body?.complaintNumber, 32) || 'CT-ISSUE';
        const title = sanitizePlainText(req.body?.title, 200);
        const description = sanitizePlainText(req.body?.description, 2500);
        const status = sanitizePlainText(req.body?.status, 40) || 'Submitted';
        const priority = (['Low', 'Medium', 'High', 'Critical'].includes(req.body?.priority)
          ? req.body.priority
          : 'Medium') as 'Low' | 'Medium' | 'High' | 'Critical';
        const officialRemarks = sanitizePlainText(req.body?.officialRemarks, 800);
        const resolutionDescription = sanitizePlainText(req.body?.resolutionDescription, 800);

        if (title.length < 3 || description.length < 8) {
          res.status(400).json({ error: 'Complaint title and description are required for summarization.' });
          return;
        }

        const result = await summarizeIssueWithAI({
          complaintNumber,
          title,
          description,
          status,
          priority,
          officialRemarks,
          resolutionDescription,
        });
        res.json(result);
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  router.post(
    '/ai/insights',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
        const actor = await resolveActorRoleFromToken({
          uid: req.authUser!.uid,
          email: req.authUser!.email ?? undefined,
          emailVerified: req.authUser!.emailVerified,
          idToken,
        });
        if (actor.role !== 'authority' && actor.role !== 'admin') {
          res.status(403).json({
            error: 'Authority or Administrator role required for operational insights.',
          });
          return;
        }

        let issues = Array.isArray(req.body?.issues)
          ? (req.body.issues as ExistingIssueCandidate[])
          : [];
        if (issues.length === 0) {
          const fetched = await fetchIssuesFromFirestoreRest();
          issues = fetched.issues.map((i) => ({
            id: i.id,
            complaintNumber: i.complaintNumber,
            title: i.title,
            description: i.description,
            categoryId: i.categoryId,
            categoryName: i.categoryName,
            areaWard: i.areaWard,
            status: i.status,
          }));
        }

        if (issues.length === 0) {
          res.status(400).json({ error: 'At least one issue record is required to generate insights.' });
          return;
        }

        const insights = await generateAuthorityInsightsWithAI({
          issues,
          roleContext: actor.role === 'admin' ? 'admin' : 'authority',
        });
        if (isGeniffyConfigured()) {
          const spaceId =
            actor.role === 'authority' && actor.departmentId
              ? `dept_${actor.departmentId}`
              : `admin_${req.authUser!.uid}`;
          void recordGeniffyInteraction(
            spaceId,
            `Operational insight generated (${issues.length} issues): ${insights.executiveSummary.slice(0, 500)}`
          );
        }
        res.json(insights);
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  router.post(
    '/ai/assistant',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
        const actor = await resolveActorRoleFromToken({
          uid: req.authUser!.uid,
          email: req.authUser!.email ?? undefined,
          emailVerified: req.authUser!.emailVerified,
          idToken,
        });
        if (actor.role !== 'authority' && actor.role !== 'admin') {
          res.status(403).json({
            error: 'Authority or Administrator role required to query the Authority Assistant.',
          });
          return;
        }

        const question = sanitizePlainText(req.body?.question, 600);
        if (question.length < 4) {
          res.status(400).json({ error: 'Provide an operational question of at least 4 characters.' });
          return;
        }

        const { issues, source } = await fetchIssuesFromFirestoreRest();
        const memorySpaceId =
          actor.role === 'authority' && actor.departmentId
            ? `dept_${actor.departmentId}`
            : `admin_${req.authUser!.uid}`;
        const memoryBriefing = await fetchGeniffyBriefing(memorySpaceId, question);
        const enrichedQuestion = memoryBriefing
          ? `${question}\n\n[Prior operational context]: ${memoryBriefing}`
          : question;

        const result = await askAuthorityAssistantWithAI({
          question: enrichedQuestion,
          issues,
          roleContext: actor.role === 'admin' ? 'admin' : 'authority',
          departmentFilter:
            actor.role === 'authority' && actor.departmentId ? actor.departmentId : undefined,
        });

        if (isGeniffyConfigured()) {
          void recordGeniffyInteraction(
            memorySpaceId,
            `Authority Q: ${question}\nSummary: ${result.answer.slice(0, 600)}`
          );
        }

        res.json({
          ...result,
          memoryEnabled: isGeniffyConfigured(),
          dataSource: source,
          scope: actor.role === 'authority' && actor.departmentId ? actor.departmentId : 'city-wide',
        });
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  router.post(
    '/ai/assist-writing',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const title = sanitizePlainText(req.body?.title, 200);
        const description = sanitizePlainText(req.body?.description, 2500);
        const locationAddress = sanitizePlainText(req.body?.locationAddress, 260);
        const areaWard = sanitizePlainText(req.body?.areaWard, 120);
        const targetLanguage = req.body?.targetLanguage === 'hi' ? 'hi' : 'en';
        const categories = Array.isArray(req.body?.categories)
          ? (req.body.categories as CategoryOption[])
          : [];

        if (description.length < 8 && title.length < 5) {
          res.status(400).json({
            error:
              'Enter at least a short draft or dictated sentence (8+ characters) before requesting AI writing assistance.',
          });
          return;
        }

        const citizenSpace = `citizen_${req.authUser!.uid}`;
        const writingBriefing = await fetchGeniffyBriefing(
          citizenSpace,
          areaWard || title || 'civic report'
        );
        const result = await assistComplaintWritingWithAI({
          title,
          description: writingBriefing
            ? `${description || title}\n\n[Citizen context]: ${writingBriefing}`
            : description || title,
          locationAddress,
          areaWard,
          targetLanguage,
          categories,
        });
        if (isGeniffyConfigured() && areaWard) {
          void recordGeniffyInteraction(
            citizenSpace,
            `Citizen prefers ${targetLanguage === 'hi' ? 'Hindi' : 'English'} reporting in ward ${areaWard}`
          );
        }
        res.json(result);
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  router.post('/help/ask', aiRateLimiter, async (req, res) => {
    try {
      const question = sanitizePlainText(req.body?.question, 600);
      const language = req.body?.language === 'hi' ? 'hi' : 'en';
      if (question.length < 3) {
        res.status(400).json({ error: 'Please enter a question of at least 3 characters.' });
        return;
      }
      const helpBriefing = await fetchGeniffyBriefing('civic_help_public', question);
      const result = await answerCivicKnowledgeWithAI({
        question: helpBriefing
          ? `${question}\n\n[Related civic guidance]: ${helpBriefing}`
          : question,
        language,
      });
      if (isGeniffyConfigured()) {
        void recordGeniffyInteraction(
          'civic_help_public',
          `Help Q (${language}): ${question}`
        );
      }
      res.json(result);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  return router;
}
