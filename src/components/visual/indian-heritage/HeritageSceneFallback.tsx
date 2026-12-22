import { ASHOKA_SPOKE_COUNT } from './heritageSceneBuilders';

export function HeritageSceneFallback({
  variant = 'hero',
  animate = true,
}: {
  variant?: 'hero' | 'auth' | 'subtle';
  animate?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden select-none"
    >
      {/* Flowing saffron & India green ambient illumination */}
      <div
        className="absolute -left-20 -top-20 h-96 w-96 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(255,153,51,0.22), transparent 70%)' }}
      />
      <div
        className="absolute -bottom-24 right-10 h-96 w-96 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(19,136,8,0.18), transparent 70%)' }}
      />

      {/* Abstract Indian architectural arch silhouettes */}
      {variant === 'hero' && (
        <svg
          viewBox="0 0 600 420"
          className="absolute inset-0 h-full w-full opacity-20 dark:opacity-25"
          fill="none"
        >
          <path
            d="M40 420 V190 A90 90 0 0 1 220 190 V420"
            stroke="#FF9933"
            strokeWidth="2"
          />
          <path
            d="M280 420 V160 A110 110 0 0 1 500 160 V420"
            stroke="#138808"
            strokeWidth="2"
          />
        </svg>
      )}

      {/* Subtle 24-spoke geometric motif (decorative only) */}
      {variant !== 'subtle' && (
        <svg
          viewBox="0 0 160 160"
          className={`absolute text-[var(--ct-brand)] dark:text-[var(--ct-accent)] ${
            variant === 'hero'
              ? 'left-8 bottom-6 h-52 w-52 opacity-[0.14] sm:h-64 sm:w-64'
              : 'right-4 bottom-4 h-36 w-36 opacity-[0.16]'
          } ${animate ? 'animate-[spin_60s_linear_infinite]' : ''}`}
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

      {/* Subtle jaali lattice */}
      <div
        className="absolute inset-0 opacity-[0.06] dark:opacity-[0.08]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '26px 26px',
        }}
      />
    </div>
  );
}
