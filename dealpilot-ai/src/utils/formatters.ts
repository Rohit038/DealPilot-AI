import type { CurrencyCode } from '../types/crm.ts';

const USD_RATE = 84; // 1 USD = 84 INR for realistic B2B conversion

export function convertCurrencyValue(amountInInr: number, currency: CurrencyCode): number {
  if (currency === 'USD') {
    return Math.round(amountInInr / USD_RATE);
  }
  return Math.round(amountInInr);
}

export function formatCurrency(amountInInr: number, currency: CurrencyCode, compact = false): string {
  const val = convertCurrencyValue(amountInInr, currency);

  if (currency === 'INR') {
    if (compact) {
      const abs = Math.abs(val);
      const sign = val < 0 ? '-' : '';
      if (abs >= 10000000) {
        return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
      }
      if (abs >= 100000) {
        return `${sign}₹${(abs / 100000).toFixed(1)} L`;
      }
      if (abs >= 1000) {
        return `${sign}₹${(abs / 1000).toFixed(0)}K`;
      }
      return `${sign}₹${abs.toLocaleString('en-IN')}`;
    }
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  }

  if (compact) {
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 1000000) {
      return `${sign}$${(abs / 1000000).toFixed(2)}M`;
    }
    if (abs >= 1000) {
      return `${sign}$${(abs / 1000).toFixed(1)}K`;
    }
    return `${sign}$${abs.toLocaleString('en-US')}`;
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isDateOverdue(isoDate: string, status?: string): boolean {
  if (status === 'Completed') return false;
  if (!isoDate) return false;
  return isoDate < getTodayIso();
}

export function generateId(prefix: string): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${rand}`;
}

export function sanitizeExternalUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
