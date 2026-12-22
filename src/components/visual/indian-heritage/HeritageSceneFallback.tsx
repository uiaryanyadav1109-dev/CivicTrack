export function HeritageSceneFallback({
  variant = 'hero',
}: {
  variant?: 'hero' | 'auth' | 'subtle';
  animate?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden select-none"
    >
      {/* Restrained saffron & India green ambient edge washes */}
      <div
        className="absolute -right-28 -top-28 h-96 w-96 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(255,153,51,0.14), transparent 70%)' }}
      />
      <div
        className="absolute -bottom-28 left-6 h-80 w-80 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(19,136,8,0.10), transparent 70%)' }}
      />

      {/* Subtle jaali lattice */}
      {variant !== 'subtle' && (
        <div
          className="absolute inset-0 opacity-[0.035] dark:opacity-[0.055]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
      )}
    </div>
  );
}
