// GET /api/research?fn=oddsboard -> every prediction-market price range in one place: Kalshi (S&P 500, Nasdaq-100, Bitcoin,
// Ether, oil, EUR/USD, Fed) and Polymarket (single stocks, market caps, earnings beats, commodities, currencies, crypto).
// Public data, no keys; cached 5 minutes. Odds are what traders pay, not a forecast and not advice.
import { parseKalshiEvents } from '../../../shared/econodds.js';
import { KALSHI_SETS, kalshiBoard, pmBoard, pmGroup, type Board } from '../../../shared/oddsboard.js';
import { cached, getJson, json, take } from '../core.js';

const KALSHI = 'https://external-api.kalshi.com/trade-api/v2';
const PM_TAGS = ['stocks', 'equities', 'earnings', 'commodities', 'forex', 'crypto'];

export async function oddsboard(): Promise<Response> {
  const { val, stale } = await cached('oddsboard', 300, async () => {
    const errors: string[] = [];
    const kalshi = (await Promise.all(KALSHI_SETS.map(async (s) => {
      try {
        if (!take('kalshi')) throw new Error('rate limit (local)');
        return parseKalshiEvents(await getJson(`${KALSHI}/events?series_ticker=${s.series}&status=open&with_nested_markets=true&limit=10`, 'kalshi', 12000)).slice(0, s.events).map((e) => kalshiBoard(e, s));
      } catch (e) { errors.push(`Kalshi ${s.name}: ${(e as Error).message}`); return [] as Board[]; }
    }))).flat();
    const seen = new Set<string>();
    const poly = (await Promise.all(PM_TAGS.map(async (tag) => {
      try {
        const evs = await getJson(`https://gamma-api.polymarket.com/events?closed=false&active=true&tag_slug=${tag}&order=volume24hr&ascending=false&limit=40`, 'polymarket', 12000);
        return (Array.isArray(evs) ? evs : []).flatMap((e: any) => { const g = pmGroup(String(e?.title ?? ''), tag); return g ? [{ e, g }] : []; });
      } catch (e) { errors.push(`Polymarket ${tag}: ${(e as Error).message}`); return []; }
    }))).flat().filter(({ e }) => e?.slug && !seen.has(e.slug) && seen.add(e.slug)).flatMap(({ e, g }) => { const b = pmBoard(e, g); return b ? [b] : []; });
    return { boards: [...kalshi, ...poly.sort((a, b) => b.vol - a.vol)], errors, asOf: Date.now() };
  });
  return json({ ...val, stale, source: 'Kalshi and Polymarket public market data (no keys); prices are what traders pay for each outcome' }, { sMaxAge: 300 });
}
