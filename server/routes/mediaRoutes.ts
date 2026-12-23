import { Router } from 'express';
import multer from 'multer';
import {
  requireAuth,
  requireVerifiedEmail,
  type AuthenticatedRequest,
} from '../authMiddleware';
import { requireActiveAccount, resolveAuthorityActor } from '../middleware/accountGuard';
import { mapReadRateLimiter, uploadRateLimiter } from '../middleware/rateLimiters';
import {
  deleteUploadedMediaFile,
  MediaUploadError,
  processAndSaveUpload,
  resolveUploadMedia,
} from '../services/mediaService';
import { sanitizeInternalErrorMessage } from '../validation';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

export function createMediaRouter(uploadsDir?: string): Router {
  const router = Router();

  router.post(
    '/uploads/image',
    uploadRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    upload.single('image'),
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'No image file provided under field "image".' });
          return;
        }
        const saved = await processAndSaveUpload({
          buffer: req.file.buffer,
          declaredMime: req.file.mimetype,
          ownerUid: req.authUser!.uid,
          uploadsDir,
        });
        res.status(201).json({
          url: saved.url,
          filename: saved.filename,
          mimeType: saved.mimeType,
          size: saved.size,
          metadataStripped: saved.metadataStripped,
        });
      } catch (error) {
        if (error instanceof MediaUploadError) {
          res.status(error.statusCode).json({ error: error.message });
          return;
        }
        res.status(500).json({
          error: sanitizeInternalErrorMessage(
            error,
            'Failed to process image upload.',
            process.env.NODE_ENV
          ),
        });
      }
    }
  );

  router.get('/uploads/:filename', mapReadRateLimiter, async (req, res) => {
    const filename = String(req.params.filename || '');
    const resolved = await resolveUploadMedia(filename, uploadsDir);
    if (!resolved) {
      res.status(/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename) ? 404 : 400).json({
        error: /^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename)
          ? 'Image not found.'
          : 'Invalid filename format.',
      });
      return;
    }

    res.setHeader('Content-Type', resolved.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'public, max-age=86400');
    if (resolved.targetPath) {
      res.sendFile(resolved.targetPath);
    } else if (resolved.buffer) {
      res.send(resolved.buffer);
    }
  });

  router.delete(
    '/uploads/:filename',
    uploadRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const filename = String(req.params.filename || '');
        const { actor } = await resolveAuthorityActor(req);
        const result = await deleteUploadedMediaFile({
          filename,
          actorUid: req.authUser!.uid,
          isAdmin: actor.role === 'admin',
          uploadsDir,
        });
        res.json(result);
      } catch (error) {
        if (error instanceof MediaUploadError) {
          res.status(error.statusCode).json({ error: error.message });
          return;
        }
        res.status(500).json({
          error: sanitizeInternalErrorMessage(
            error,
            'Failed to delete uploaded media.',
            process.env.NODE_ENV
          ),
        });
      }
    }
  );

  return router;
}
