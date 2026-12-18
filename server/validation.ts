export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ImageValidationResult {
  valid: boolean;
  detectedMime?: AllowedImageMime;
  extension?: 'jpg' | 'png' | 'webp';
  error?: string;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Verifies real binary magic bytes rather than trusting client-supplied file extensions or headers.
 */
export function validateImageBuffer(
  buffer: Buffer,
  declaredMime?: string
): ImageValidationResult {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { valid: false, error: 'Image exceeds the 5 MB maximum upload size.' };
  }
  if (buffer.length < 12) {
    return { valid: false, error: 'File is too small to be a valid image.' };
  }

  let detectedMime: AllowedImageMime | undefined;
  let extension: 'jpg' | 'png' | 'webp' | undefined;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    detectedMime = 'image/jpeg';
    extension = 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  else if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    detectedMime = 'image/png';
    extension = 'png';
  }
  // WebP: RIFF....WEBP
  else if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    detectedMime = 'image/webp';
    extension = 'webp';
  }

  if (!detectedMime || !extension) {
    return {
      valid: false,
      error: 'Unsupported file format. Only valid JPEG, PNG, and WebP images are permitted.',
    };
  }

  if (
    declaredMime &&
    declaredMime !== 'application/octet-stream' &&
    declaredMime !== detectedMime &&
    !(declaredMime === 'image/jpg' && detectedMime === 'image/jpeg')
  ) {
    return {
      valid: false,
      error: `MIME mismatch: file header indicates ${detectedMime} but ${declaredMime} was declared.`,
    };
  }

  return { valid: true, detectedMime, extension };
}

/**
 * Strips control characters and normalizes whitespace safely.
 */
export function sanitizePlainText(input: unknown, maxLength = 2000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isSafeUploadFilename(filename: string): boolean {
  return /^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename);
}

export function buildOpenApiSpec(serverUrl: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'CivicTrack API',
      version: '1.0.0',
      description:
        'CivicTrack hybrid backend API providing Firebase ID token verification, secure image upload validation, and Gemini-powered civic issue triage & insight generation. Persistent entity CRUD and RBAC are enforced via Cloud Firestore and hardened firestore.rules.',
    },
    servers: [{ url: serverUrl || 'http://localhost:3000' }],
    components: {
      securitySchemes: {
        FirebaseBearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Firebase Authentication ID token obtained via getIdToken().',
        },
      },
    },
    paths: {
      '/api/health': {
        get: {
          summary: 'Service health and integration status',
          responses: {
            '200': { description: 'Backend operational status' },
          },
        },
      },
      '/api/auth/me': {
        get: {
          summary: 'Verify Firebase ID token and return authenticated claims',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Authenticated user claims' },
            '401': { description: 'Missing or invalid Bearer token' },
          },
        },
      },
      '/api/uploads/image': {
        post: {
          summary: 'Validate and store civic issue or resolution photograph (JPEG/PNG/WebP, max 5MB)',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '201': { description: 'Validated image stored and URL returned' },
            '400': { description: 'Invalid image signature or oversized file' },
            '401': { description: 'Unauthorized' },
          },
        },
      },
      '/api/ai/categorize': {
        post: {
          summary: 'AI-assisted issue categorization using Gemini Interactions API',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Explainable category suggestion' },
            '503': { description: 'Gemini API key not configured' },
          },
        },
      },
      '/api/ai/analyze': {
        post: {
          summary: 'Comprehensive AI issue triage: category, severity recommendation, summary, and duplicate scan',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Explainable AI triage report' },
          },
        },
      },
      '/api/ai/similar': {
        post: {
          summary: 'Detect similar active civic reports near the submitted issue',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Ranked similar issue candidates with similarity rationale' },
          },
        },
      },
      '/api/ai/insights': {
        post: {
          summary: 'Summarize recurring civic problems and generate actionable insights for authorities',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Executive municipal briefing and hotspot recommendations' },
          },
        },
      },
    },
  };
}
