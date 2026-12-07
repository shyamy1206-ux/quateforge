import type { LeakageAlert } from './leakageDetector';
import type { PricingBreakdown } from './pricingEngine';
import type { JobSpecInput, SensitivityOverrides } from './validators';

export const SAVED_QUOTES_STORAGE_KEY = 'quoteforge_saved_quotes_v1';

export interface SavedQuoteRecord {
  id: string;
  savedAt: string;
  jobName: string;
  job: JobSpecInput;
  overrides: Required<SensitivityOverrides>;
  breakdown: PricingBreakdown;
  alerts: LeakageAlert[];
}

export function loadSavedQuotes(): SavedQuoteRecord[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(SAVED_QUOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedQuoteRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveQuoteToStorage(
  record: Omit<SavedQuoteRecord, 'id' | 'savedAt'>
): SavedQuoteRecord {
  const savedRecord: SavedQuoteRecord = {
    ...record,
    id: `qf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    const existing = loadSavedQuotes();
    const updated = [savedRecord, ...existing];
    window.localStorage.setItem(SAVED_QUOTES_STORAGE_KEY, JSON.stringify(updated));
  }

  return savedRecord;
}

export function deleteSavedQuote(quoteId: string): SavedQuoteRecord[] {
  const existing = loadSavedQuotes();
  const updated = existing.filter((q) => q.id !== quoteId);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SAVED_QUOTES_STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}
