import { useEffect, useState } from 'react';
import { ImageOff, RefreshCw } from 'lucide-react';

export function CivicImage({
  src,
  alt,
  className = 'h-full w-full object-cover',
  wrapperClassName = 'relative overflow-hidden',
  fallbackLabel = 'Image unavailable',
  allowRetry = true,
  loading = 'lazy',
}: {
  src?: string | null;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallbackLabel?: string;
  allowRetry?: boolean;
  loading?: 'lazy' | 'eager';
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    setRetryCount(0);
  }, [src]);

  if (!src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-[var(--ct-surface-subtle)] p-4 text-center text-xs text-[var(--ct-muted)] ${wrapperClassName}`}
      >
        <ImageOff className="h-5 w-5 opacity-60" />
        <span>{fallbackLabel}</span>
      </div>
    );
  }

  const resolvedSrc =
    retryCount > 0 && !src.startsWith('blob:') && !src.startsWith('data:')
      ? `${src}${src.includes('?') ? '&' : '?'}r=${retryCount}`
      : src;

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[var(--ct-surface-subtle)] p-4 text-center text-xs text-[var(--ct-muted)] ${wrapperClassName}`}
      >
        <ImageOff className="h-5 w-5 opacity-65" />
        <span>{fallbackLabel}</span>
        {allowRetry && !src.startsWith('blob:') && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setFailed(false);
              setLoaded(false);
              setRetryCount((c) => c + 1);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ct-ink)] hover:bg-[var(--ct-canvas)]"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Retry</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`relative ${wrapperClassName}`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="ct-skeleton-shimmer absolute inset-0 bg-[var(--ct-surface-subtle)]"
        />
      )}
      <img
        src={resolvedSrc}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`${className} transition-opacity duration-200 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
