import { useTranslation } from 'react-i18next';
import { useSyncExternalStore } from 'react';
import { clock } from '@/lib/clock';
import { formatIstTime, getCountdown, pad2 } from '@/lib/ist';

/** Live countdown to `targetMs` (epoch ms). Timezone-independent; labelled in IST. */
export function Countdown({ targetMs }: { targetMs: number }) {
  const { t } = useTranslation();
  // Snapshot is the whole-second remaining, so we re-render once per second.
  const secondsLeft = useSyncExternalStore(clock.subscribe, () => Math.ceil(Math.max(0, targetMs - clock.now()) / 1000));
  const parts = getCountdown(targetMs, targetMs - secondsLeft * 1000);
  const units = [
    { key: 'days', value: String(parts.days).padStart(2, '0') },
    { key: 'hours', value: pad2(parts.hours) },
    { key: 'minutes', value: pad2(parts.minutes) },
    { key: 'seconds', value: pad2(parts.seconds) },
  ] as const;
  const spoken = `${parts.days} days, ${parts.hours} hours, ${parts.minutes} minutes`;

  return (
    <section aria-labelledby="countdown-label" className="w-full">
      <h2 id="countdown-label" className="sr-only">
        {t('comingSoon.countdownLabel')}
      </h2>
      {/* Screen readers get a per-minute summary instead of a per-second announcement. */}
      <p className="sr-only" aria-live="polite">
        {spoken}
      </p>
      <div className="grid grid-cols-4 gap-2 sm:gap-4" aria-hidden data-testid="countdown">
        {units.map((u) => (
          <div key={u.key} className="rounded-lg border bg-card/80 px-2 py-3 text-center shadow-sm backdrop-blur sm:px-4 sm:py-5">
            <div className="font-mono text-3xl font-bold tabular sm:text-5xl" data-unit={u.key}>
              {u.value}
            </div>
            <div className="mt-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">{t(`comingSoon.${u.key}`)}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm text-muted-foreground">{t('comingSoon.launchTime', { time: formatIstTime(targetMs) })}</p>
    </section>
  );
}
