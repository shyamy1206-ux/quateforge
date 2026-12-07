import type { LeakageAlert } from './leakageDetector';
import type { PricingBreakdown } from './pricingEngine';
import type { JobSpecInput, SensitivityOverrides } from './validators';

export const SAVED_QUOTES_STORAGE_KEY = 'quoteforge_saved_quotes_v1';
const QUOTES_UPDATED_EVENT = 'quoteforge:quotes-updated';

export interface SavedQuoteRecord {
  id: string;
  savedAt: string;
  jobName: string;
  job: JobSpecInput;
  overrides: Required<SensitivityOverrides>;
  breakdown: PricingBreakdown;
  alerts: LeakageAlert[];
}

const EMPTY_QUOTES: SavedQuoteRecord[] = [];
let cachedRawValue: string | null | undefined;
let cachedParsedQuotes: SavedQuoteRecord[] = EMPTY_QUOTES;

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidSavedQuoteRecord(value: unknown): value is SavedQuoteRecord {
  if (!isObjectRecord(value)) return false;
  if (
    typeof value.id !== 'string' ||
    typeof value.savedAt !== 'string' ||
    typeof value.jobName !== 'string'
  ) {
    return false;
  }
  if (!isObjectRecord(value.job) || typeof value.job.id !== 'string') {
    return false;
  }
  if (!isObjectRecord(value.breakdown)) {
    return false;
  }
  const b = value.breakdown;
  if (
    typeof b.materialName !== 'string' ||
    typeof b.urgency !== 'string' ||
    typeof b.quantity !== 'number' ||
    !Number.isFinite(b.quantity) ||
    typeof b.recommendedQuotePriceInr !== 'number' ||
    !Number.isFinite(b.recommendedQuotePriceInr) ||
    typeof b.minimumWalkAwayFloorPriceInr !== 'number' ||
    !Number.isFinite(b.minimumWalkAwayFloorPriceInr) ||
    typeof b.netProfitMarginPct !== 'number' ||
    !Number.isFinite(b.netProfitMarginPct)
  ) {
    return false;
  }
  if (!Array.isArray(value.alerts)) {
    return false;
  }
  return true;
}

export function loadSavedQuotes(): SavedQuoteRecord[] {
  if (typeof window === 'undefined') {
    return EMPTY_QUOTES;
  }
  try {
    const raw = window.localStorage.getItem(SAVED_QUOTES_STORAGE_KEY);
    if (raw === cachedRawValue) {
      return cachedParsedQuotes;
    }
    cachedRawValue = raw;
    if (!raw) {
      cachedParsedQuotes = EMPTY_QUOTES;
      return cachedParsedQuotes;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedParsedQuotes = EMPTY_QUOTES;
      return cachedParsedQuotes;
    }
    cachedParsedQuotes = parsed.filter(isValidSavedQuoteRecord);
    return cachedParsedQuotes;
  } catch {
    cachedRawValue = undefined;
    cachedParsedQuotes = EMPTY_QUOTES;
    return EMPTY_QUOTES;
  }
}

export function getServerSavedQuotesSnapshot(): SavedQuoteRecord[] {
  return EMPTY_QUOTES;
}

export function subscribeToSavedQuotes(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SAVED_QUOTES_STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(QUOTES_UPDATED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(QUOTES_UPDATED_EVENT, onStoreChange);
  };
}

function notifyQuotesUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(QUOTES_UPDATED_EVENT));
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
    try {
      const existing = loadSavedQuotes();
      const updated = [savedRecord, ...existing];
      const serialized = JSON.stringify(updated);
      window.localStorage.setItem(SAVED_QUOTES_STORAGE_KEY, serialized);
      cachedRawValue = serialized;
      cachedParsedQuotes = updated;
      notifyQuotesUpdated();
    } catch {
      // Ignore storage quota or restricted-mode errors gracefully
    }
  }

  return savedRecord;
}

export function deleteSavedQuote(quoteId: string): SavedQuoteRecord[] {
  const existing = loadSavedQuotes();
  const updated = existing.filter((q) => q.id !== quoteId);
  if (typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(updated);
      window.localStorage.setItem(SAVED_QUOTES_STORAGE_KEY, serialized);
      cachedRawValue = serialized;
      cachedParsedQuotes = updated;
      notifyQuotesUpdated();
    } catch {
      // Ignore storage quota or restricted-mode errors gracefully
    }
  }
  return updated;
}
