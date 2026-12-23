import { useLanguage } from '../context/LanguageContext';

const LANGUAGES = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'hi', label: 'हिं', name: 'Hindi' },
  { code: 'bn', label: 'বাং', name: 'Bengali' },
] as const;

export function LanguageSwitcher({
  ariaLabel = 'Language switcher',
  className = '',
}: {
  ariaLabel?: string;
  className?: string;
}) {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex h-9 shrink-0 items-center rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] p-0.5 text-xs font-semibold ${className}`}
    >
      {LANGUAGES.map((item) => {
        const active = language === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLanguage(item.code)}
            aria-label={item.name}
            aria-pressed={active}
            className={`whitespace-nowrap rounded-md px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ct-ring)] ${
              active
                ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-2xs'
                : 'text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
