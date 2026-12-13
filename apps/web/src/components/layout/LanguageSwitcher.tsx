import { useTranslation } from 'react-i18next';
import { loadLanguage, type Lang } from '@/i18n';
import { cn } from '@/lib/cn';

const LANGS: { code: Lang; label: string; name: string }[] = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'hi', label: 'हिं', name: 'हिंदी' },
];

/** English / Hindi toggle. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  return (
    <div role="group" aria-label={t('common.language')} className={cn('inline-flex rounded-md border p-0.5 text-xs', className)}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={current === l.code}
          aria-label={l.name}
          onClick={() => void loadLanguage(l.code)}
          className={cn(
            'min-h-8 min-w-9 rounded px-2 font-medium transition-colors',
            current === l.code ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
