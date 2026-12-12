import { cn } from '@/lib/cn';

const COLORS: Record<string, string> = {
  BTC: '#F7931A', ETH: '#627EEA', USDT: '#26A17B', SOL: '#9945FF', XRP: '#23292F', DOGE: '#C2A633', ADA: '#0033AD', TRX: '#EB0029',
  POL: '#8247E5', DOT: '#E6007A', LTC: '#345D9D', LINK: '#2A5ADA', AVAX: '#E84142', SHIB: '#FFA409', BNB: '#F3BA2F', INR: '#0F766E',
};

/** Neutral lettermark (no third-party logos bundled). */
export function AssetIcon({ asset, className }: { asset: string; className?: string }) {
  const bg = COLORS[asset] ?? '#475569';
  return (
    <span aria-hidden className={cn('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white', className)} style={{ background: bg }}>
      {asset === 'INR' ? '₹' : asset.slice(0, 3)}
    </span>
  );
}
