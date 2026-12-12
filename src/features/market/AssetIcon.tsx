import { cn } from '@/lib/cn';

const COLORS: Record<string, string> = {
  BTC: '#F7931A', ETH: '#627EEA', USDT: '#26A17B', SOL: '#9945FF', XRP: '#23292F', DOGE: '#C2A633', ADA: '#0033AD', TRX: '#EB0029',
  POL: '#8247E5', DOT: '#E6007A', LTC: '#345D9D', LINK: '#2A5ADA', AVAX: '#E84142', SHIB: '#FFA409', BNB: '#F3BA2F', INR: '#0F766E',
};

/** Neutral lettermark (no third-party logos bundled). */
export function AssetIcon({ asset, className }: { asset: string; className?: string }) {
  const bg = COLORS[asset] ?? '#475569';
  const fg = textOn(bg);
  return (
    <span aria-hidden className={cn('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold', className)} style={{ background: bg, color: fg }}>
      {asset === 'INR' ? '₹' : asset.slice(0, 3)}
    </span>
  );
}

/** Black or white, whichever contrasts more with `hex` (always at least 4.5:1). */
function textOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (l + 0.05) / 0.05 > 1.05 / (l + 0.05) ? '#000' : '#fff';
}
