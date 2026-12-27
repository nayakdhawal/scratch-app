const CACHE_KEY = 'scratch-fx-rates';
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

interface RateCache {
  base: string;
  rates: Record<string, number>;
  fetchedAt: number;
}

// In-memory rates (populated on load)
let ratesCache: RateCache | null = null;

function readCache(): RateCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed: RateCache = JSON.parse(raw);
    if (Date.now() - parsed.fetchedAt > CACHE_TTL) return null;
    return parsed;
  } catch { return null; }
}

function writeCache(c: RateCache) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch {}
}

export async function loadExchangeRates(): Promise<void> {
  const cached = readCache();
  if (cached) { ratesCache = cached; }
  // Always attempt refresh in background if stale / missing
  try {
    const res = await fetch('https://api.frankfurter.app/latest');
    if (!res.ok) return;
    const data = await res.json();
    const cache: RateCache = {
      base: (data.base as string).toUpperCase(),
      rates: data.rates as Record<string, number>,
      fetchedAt: Date.now(),
    };
    cache.rates[cache.base] = 1; // add base itself
    ratesCache = cache;
    writeCache(cache);
  } catch { /* offline — use whatever is in cache */ }
}

const CURRENCY_RE = /^([\d,_\.]+)\s+([a-z]{3})\s+(?:to|in)\s+([a-z]{3})$/i;

export function parseCurrency(line: string): { result: number; label: string } | null {
  const m = line.trim().match(CURRENCY_RE);
  if (!m) return null;
  const amount = parseFloat(m[1].replace(/[,_]/g, ''));
  const from = m[2].toUpperCase();
  const to   = m[3].toUpperCase();
  if (!ratesCache) return null;
  const { base, rates } = ratesCache;
  // Convert: from → base → to
  const fromRate = from === base ? 1 : rates[from];
  const toRate   = to   === base ? 1 : rates[to];
  if (!fromRate || !toRate) return null;
  const result = (amount / fromRate) * toRate;
  return { result, label: to };
}
