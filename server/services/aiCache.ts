import crypto from 'crypto';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_AI_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 180;
const aiResponseCache = new Map<string, CacheEntry<unknown>>();

export function buildAiCacheKey(namespace: string, payload: unknown): string {
  const serialized = JSON.stringify(payload);
  const hash = crypto.createHash('sha256').update(serialized).digest('hex').slice(0, 24);
  return `${namespace}:${hash}`;
}

export function getCachedAiResult<T>(key: string): T | null {
  const entry = aiResponseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    aiResponseCache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCachedAiResult<T>(
  key: string,
  value: T,
  ttlMs = DEFAULT_AI_CACHE_TTL_MS
): void {
  if (aiResponseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = aiResponseCache.keys().next().value;
    if (oldestKey) {
      aiResponseCache.delete(oldestKey);
    }
  }
  aiResponseCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

export function clearAiCache(): void {
  aiResponseCache.clear();
}
