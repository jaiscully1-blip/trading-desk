// Odds board: every prediction-market price range in one place. Kalshi (regulated US exchange) for index, crypto, oil,
// currency and Fed ranges; Polymarket for single stocks ("What will NVDA hit"), market caps, earnings beats, commodities,
// currencies and crypto. Both public, no keys. Odds are what traders pay, not forecasts we make. Pure + tested.
import type { EconEvent } from './econodds';

export type OddsGroup = 'Indexes' | 'Stocks' | 'Earnings' | 'Crypto' | 'Commodities & FX' | 'Rates';
export const ODDS_GROUPS: OddsGroup[] = ['Indexes', 'Stocks', 'Earnings', 'Crypto', 'Commodities & FX', 'Rates'];

/** Kalshi series shown (checked 2026-11-28: these have open events; older tickers without "KX" are retired). */
export const KALSHI_SETS: { group: OddsGroup; series: string; name: string; events: number }[] = [
  { group: 'Indexes', series: 'KXINX', name: 'S&P 500 close', events: 2 },
  { group: 'Indexes', series: 'KXINXY', name: 'S&P 500 at year end', events: 2 },
  { group: 'Indexes', series: 'KXINXMAXY', name: 'S&P 500 high this year', events: 1 },
  { group: 'Indexes', series: 'KXNASDAQ100', name: 'Nasdaq-100 close', events: 2 },
  { group: 'Indexes', series: 'KXNASDAQ100Y', name: 'Nasdaq-100 at year end', events: 1 },
  { group: 'Crypto', series: 'KXBTC', name: 'Bitcoin price', events: 1 },
  { group: 'Crypto', series: 'KXETH', name: 'Ether price', events: 1 },
  { group: 'Crypto', series: 'KXBTCMAXY', name: 'Bitcoin high this year', events: 1 },
  { group: 'Commodities & FX', series: 'KXWTI', name: 'WTI oil', events: 1 },
  { group: 'Commodities & FX', series: 'KXEURUSD', name: 'EUR/USD', events: 1 },
  { group: 'Rates', series: 'KXFED', name: 'Fed funds rate after the meeting', events: 2 },
];

export interface Rung { label: string; p: number }
export interface Board { group: OddsGroup; src: 'Kalshi' | 'Polymarket'; title: string; url: string; closes: string | null; vol: number; rungs: Rung[]; likeliest: string | null; median: string | null }

/** Kalshi writes range ends as 7,274.9999 or 3.4999: shown as 7,275 / 3.5. */
export const tidy = (label: string) => label.replace(/(\d[\d,]*)\.(\d*?)(9{2,})(?!\d)/g, (_m, int: string, dec: string, nines: string) => { const n = Number(`${int.replace(/,/g, '')}.${dec}${nines}`), step = 10 ** -(dec.length), v = Math.round((n + step / 10) / step) * step; return dec.length ? v.toFixed(dec.length) : v.toLocaleString('en-US'); });

/** A Kalshi event as a ladder: every range with its odds (normalised so they add to 100%), the most likely range, and the
 *  middle of the distribution (the range where the running total passes 50%) when the ranges are ordered by price. */
export function kalshiBoard(e: EconEvent, set: { group: OddsGroup; series: string; name: string }): Board {
  const sum = e.outcomes.reduce((a, o) => a + o.p, 0) || 1;
  const ordered = e.outcomes.every((o) => o.strike != null) && e.outcomes.length > 2;
  const rungs = e.outcomes.map((o) => ({ label: tidy(o.label), p: ordered ? o.p / sum : o.p }));
  let median: string | null = null;
  if (ordered) { let run = 0; for (const r of rungs) { run += r.p; if (run >= 0.5) { median = r.label; break; } } }
  const top = [...rungs].sort((a, b) => b.p - a.p)[0];
  return { group: set.group, src: 'Kalshi', title: `${set.name}: ${e.title}`, url: `https://kalshi.com/markets/${set.series.toLowerCase()}`, closes: Number.isFinite(e.closes) ? new Date(e.closes).toISOString().slice(0, 10) : null, vol: e.volume, rungs, likeliest: top?.label ?? null, median };
}

const num = (s: string) => { const m = /[-+]?\$?\s?([\d,]+(?:\.\d+)?)\s*([kmbt])?/i.exec(s); if (!m) return null; const v = Number(m[1].replace(/,/g, '')); const mult = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[(m[2] ?? '').toLowerCase()] ?? 1; return Number.isFinite(v) ? v * mult : null; };
const arr = (v: unknown): string[] => { if (Array.isArray(v)) return v.map(String); try { const j = JSON.parse(String(v ?? '[]')); return Array.isArray(j) ? j.map(String) : []; } catch { return []; } };

/** Which group a Polymarket event belongs in, by its tag and title. */
export function pmGroup(title: string, tag: string): OddsGroup | null {
  if (/S&P|Nasdaq|Dow Jones|Russell|\bSPX\b|\bNDX\b/i.test(title)) return 'Indexes';
  if (tag === 'earnings' || /beat (quarterly )?earnings|\bEPS\b/i.test(title)) return 'Earnings';
  if (tag === 'crypto') return /bitcoin|ethereum|\bBTC\b|\bETH\b|solana|\bSOL\b|XRP/i.test(title) && /price|hit|above|below|reach|high|low/i.test(title) ? 'Crypto' : null;
  if (tag === 'commodities' || tag === 'forex') return 'Commodities & FX';
  if (tag === 'stocks' || tag === 'equities') return /fear & greed|circuit breaker/i.test(title) ? 'Indexes' : 'Stocks';
  return null;
}

/** A Polymarket event as a ladder: every open market's "Yes" price. Price levels ("↑ $200", "↓ $150") are ordered from
 *  the highest target down; other questions by odds. Resolved markets are left out. */
export function pmBoard(e: any, group: OddsGroup): Board | null {
  const ms = ((e?.markets ?? []) as any[]).filter((m) => !m.closed && m.active !== false);
  const rungs = ms.map((m) => { const names = arr(m.outcomes), prices = arr(m.outcomePrices).map(Number); const yes = names.findIndex((n) => /^yes$/i.test(n)); const p = prices[yes >= 0 ? yes : 0]; return { label: String(m.groupItemTitle || m.question || ''), p, up: /↑|above|high|reach/i.test(String(m.groupItemTitle ?? '')) ? 1 : /↓|below|low|dip/i.test(String(m.groupItemTitle ?? '')) ? -1 : 0, n: num(String(m.groupItemTitle ?? '')) }; })
    .filter((r) => r.label && Number.isFinite(r.p));
  if (!rungs.length) return null;
  const priced = rungs.every((r) => r.n != null);
  rungs.sort((a, b) => (priced ? (b.up - a.up) || (b.up >= 0 ? b.n! - a.n! : a.n! - b.n!) : b.p - a.p));
  const top = [...rungs].sort((a, b) => b.p - a.p)[0];
  return { group, src: 'Polymarket', title: String(e.title ?? ''), url: `https://polymarket.com/event/${e.slug}`, closes: e.endDate ? String(e.endDate).slice(0, 10) : null, vol: Number(e.volume24hr) || 0, rungs: rungs.slice(0, 24).map(({ label, p }) => ({ label, p })), likeliest: rungs.length > 1 ? top.label : null, median: null };
}
