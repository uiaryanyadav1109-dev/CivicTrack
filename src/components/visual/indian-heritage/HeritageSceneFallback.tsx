import { ASHOKA_SPOKE_COUNT } from './heritageSceneBuilders';

export function HeritageSceneFallback({
  variant = 'hero',
}: {
  variant?: 'hero' | 'auth' | 'subtle';
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Subtle sandstone & tricolour ambient glow */}
      <div
        className="absolute -right-24 -top-24 h-80 w-80 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(255,153,51,0.18), transparent 70%)' }}
      />
      <div
        className="absolute -bottom-24 left-8 h-72 w-72 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(19,136,8,0.14), transparent 70%)' }}
      />

      {/* Subtle 24-spoke geometric motif (decorative only) */}
      {variant !== 'subtle' && (
        <svg
          viewBox="0 0 160 160"
          className={`absolute text-[var(--ct-brand)] dark:text-[var(--ct-accent)] ${
            variant === 'hero'
              ? 'right-6 top-8 h-56 w-56 opacity-[0.09] sm:h-72 sm:w-72'
              : 'right-4 bottom-4 h-36 w-36 opacity-[0.12]'
          }`}
          fill="none"
        >
          <circle cx="80" cy="80" r="68" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="80" cy="80" r="12" stroke="currentColor" strokeWidth="2" />
          {Array.from({ length: ASHOKA_SPOKE_COUNT }).map((_, idx) => (
            <line
              key={idx}
              x1="80"
              y1="12"
              x2="80"
              y2="80"
              stroke="currentColor"
              strokeWidth="1.2"
              transform={`rotate(${(idx * 360) / ASHOKA_SPOKE_COUNT} 80 80)`}
            />
          ))}
        </svg>
      )}

      {/* Subtle jaali lattice strip */}
      <div
        className="absolute inset-0 opacity-[0.035] dark:opacity-[0.05]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />
    </div>
  );
}
