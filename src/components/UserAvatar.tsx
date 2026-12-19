import { useState } from 'react';
import { Shield, User, Wrench } from 'lucide-react';
import type { AuthorityLevel, UserRole } from '../types/civic';

export function UserAvatar({
  name,
  imageUrl,
  role = 'citizen',
  authorityLevel,
  size = 'md',
  isDemoSeed = false,
}: {
  name: string;
  imageUrl?: string;
  role?: UserRole;
  authorityLevel?: AuthorityLevel;
  size?: 'sm' | 'md' | 'lg';
  isDemoSeed?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = (name || 'CT')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const sizeClass =
    size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-14 w-14 text-base' : 'h-10 w-10 text-xs';

  const ringClass =
    role === 'admin'
      ? 'border-violet-400/70 bg-violet-500/15 text-violet-700 dark:text-violet-300'
      : role === 'authority'
        ? authorityLevel === 'field_officer'
          ? 'border-amber-400/70 bg-amber-500/15 text-amber-700 dark:text-amber-300'
          : 'border-indigo-400/70 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
        : 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] text-[var(--color-selection-text)]';

  const RoleIcon =
    role === 'admin'
      ? Shield
      : role === 'authority' && authorityLevel === 'field_officer'
        ? Wrench
        : User;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 font-semibold ${sizeClass} ${ringClass}`}
      title={isDemoSeed ? `${name} (Demo Profile)` : name}
    >
      {imageUrl && !imgFailed ? (
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{initials || <RoleIcon className="h-4 w-4" />}</span>
      )}
    </div>
  );
}
