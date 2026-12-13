import { describe, expect, it } from 'vitest';
import { assetDecimals, floorTo, formatCrypto, formatINR, formatINRCompact, formatINRPrice, formatNumber, formatPercent, formatPrice } from '@/lib/format';

describe('Indian number formatting', () => {
  it('formats INR with lakh/crore grouping', () => {
    expect(formatINR(100000)).toBe('₹1,00,000.00');
    expect(formatINR(12345678.9)).toBe('₹1,23,45,678.90');
    expect(formatINR('999.5')).toBe('₹999.50');
    expect(formatINR(0)).toBe('₹0.00');
    expect(formatINR(-1500)).toBe('-₹1,500.00');
  });

  it('returns an em dash for missing or invalid values', () => {
    expect(formatINR(null)).toBe('—');
    expect(formatINR(undefined)).toBe('—');
    expect(formatINR('abc')).toBe('—');
    expect(formatCrypto('', 'BTC')).toBe('—');
  });

  it('uses more decimals for tiny INR prices', () => {
    expect(formatINRPrice(8500000)).toBe('₹85,00,000.00');
    expect(formatINRPrice(0.5)).toBe('₹0.5000');
    expect(formatINRPrice(0.0021)).toBe('₹0.00210000');
  });

  it('compacts INR into lakh and crore', () => {
    expect(formatINRCompact(25_000_000)).toBe('₹2.5 Cr');
    expect(formatINRCompact(450_000)).toBe('₹4.5 L');
    expect(formatINRCompact(12_345)).toBe('₹12,345');
  });

  it('formats plain numbers with Indian grouping', () => {
    expect(formatNumber(1234567.891, 2)).toBe('12,34,567.89');
  });
});

describe('crypto precision', () => {
  it('uses per-asset decimals', () => {
    expect(assetDecimals('BTC')).toBe(8);
    expect(assetDecimals('eth')).toBe(6);
    expect(assetDecimals('SHIB')).toBe(0);
    expect(assetDecimals('UNKNOWN')).toBe(6);
    expect(assetDecimals('BTC', 4)).toBe(4);
  });

  it('formats crypto amounts at asset precision', () => {
    expect(formatCrypto(0.001234, 'BTC')).toBe('0.00123400 BTC');
    expect(formatCrypto('1.5', 'ETH')).toBe('1.500000 ETH');
    expect(formatCrypto(1234567, 'SHIB')).toBe('12,34,567 SHIB');
    expect(formatCrypto(2, 'SOL', { symbol: false })).toBe('2.0000');
  });

  it('formats prices by quote', () => {
    expect(formatPrice(8500000, 'INR')).toBe('₹85,00,000.00');
    expect(formatPrice(95000.5, 'USDT')).toBe('95,000.50');
    expect(formatPrice(0.12345, 'USDT')).toBe('0.1235');
  });

  it('floors amounts so "max" never exceeds balance', () => {
    expect(floorTo(0.123456789, 6)).toBe(0.123456);
    expect(floorTo(1.999999999, 2)).toBe(1.99);
    expect(floorTo(0.3, 1)).toBe(0.3);
  });
});

describe('percent', () => {
  it('signs percentages', () => {
    expect(formatPercent(2.345)).toBe('+2.35%');
    expect(formatPercent('-1.2')).toBe('-1.20%');
    expect(formatPercent(0)).toBe('0.00%');
  });
});
