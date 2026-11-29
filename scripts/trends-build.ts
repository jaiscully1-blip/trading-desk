// Nightly Global trends collector -> published/trends.json (one record per thing, first / last seen per country). Run by
// .github/workflows/trends.yml. Free public sources only; a source that fails is skipped for the night and listed in
// `errors` (never filled in). Research, not advice; nothing here can trade. Run locally:
//   SEC_USER_AGENT="your-app contact@example.com" npx --yes tsx@4.19.2 scripts/trends-build.ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cpsc, fda } from '../shared/wmon';
import { ECON, itunesGenres, parseNager, parseWb } from '../shared/globaltrends';
import { ytTrending } from '../shared/globaltrends';
import { parseKalshiEvents } from '../shared/econodds';
import { kalshiBoard } from '../shared/oddsboard';
import { APPROVAL_PAGES, APPROVAL_SERIES, POLL_MIN_TWO, POLL_PAGES, approvalOf, parseWikiApproval, parseDbnomicsCci, parseOwidTrust, electionCountry, electionOf, parseEurostatCci, parseOecdCci, parseWikiPolls, type Mood } from '../shared/mood';
import { BAN_FEEDS, COUNTRIES, WIKI_LANGS, addNews, addRaises, banUrl, gnewsItems, type News, appleTop, emptyDb, formdDoc, formdHits, ghRising, hfTrending, kworbTop, mergeNight, phFeed, prune, steamTop, wikiTop, type Item, type Raise, type TrendDb } from '../shared/globaltrends';

const OUT = process.env.TRENDS_OUT ?? 'published/trends.json';
const UA = 'Mozilla/5.0 (compatible; trade-desk-research/0.1; personal research project)';
const SEC_UA = process.env.SEC_USER_AGENT;
const today = new Date().toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
const errors: string[] = [];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(url: string, kind: 'json' | 'text' = 'json', headers: Record<string, string> = {}): Promise<any> {
  for (let i = 0; i < 3; i++) {
    let r: Response;
    try { r = await fetch(url, { headers: { 'user-agent': UA, ...headers }, redirect: 'follow', signal: AbortSignal.timeout(45000) }); }
    catch (e) { if (i < 2) { await sleep(3000 * (i + 1)); continue; } throw e; } // timeouts and dropped connections: try again
    if (r.status === 429 || r.status >= 500) { await sleep(4000 * (i + 1)); continue; } // back off, then try again
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return kind === 'json' ? r.json() : r.text();
  }
  throw new Error('no answer after 3 tries');
}
const tryAdd = async (label: string, items: Item[], f: () => Promise<Item[]>) => { try { const x = await f(); if (!x.length) errors.push(`${label}: empty`); items.push(...x); } catch (e) { errors.push(`${label}: ${(e as Error).message}`); } };

const prev: TrendDb = (() => { try { return existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : emptyDb(); } catch { return emptyDb(); } })();
const items: Item[] = [];
// Form D window: since the last collection (every 2 weeks), at most 31 days; filings already saved are skipped
const day0 = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const fdFrom = process.env.TRENDS_FD_FROM ?? day0(Math.max(Date.now() - 31 * 86400_000, prev.updated ? Date.parse(`${prev.updated}T00:00:00Z`) - 86400_000 : Date.now() - 15 * 86400_000)), fdTo = process.env.TRENDS_FD_TO ?? today;

/** Run jobs a few at a time (each with a pause after it), so a slow source does not hold up the whole night. */
async function pool<T>(jobs: T[], n: number, run: (j: T) => Promise<void>, pauseMs: number) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (i < jobs.length) { const j = jobs[i++]; await run(j); await sleep(pauseMs); } }));
}
// charts per country, by source: Apple (slowest, 4 at a time), Steam (3), Spotify via Kworb (2, it is a small site)
await pool(COUNTRIES.flatMap((c) => (['top-free', 'top-paid'] as const).map((feed) => ({ c, feed }))), 4, ({ c, feed }) =>
  tryAdd(`apps ${c.cc} ${feed}`, items, async () => appleTop(await get(`https://rss.marketingtools.apple.com/api/v2/${c.cc}/apps/${feed}/25/apps.json`), c.cc, feed === 'top-free' ? 'apps-free' : 'apps-paid')), 300);
await pool(COUNTRIES.filter((c) => c.steam), 3, (c) => tryAdd(`steam ${c.cc}`, items, async () => steamTop(await get(`https://store.steampowered.com/api/featuredcategories?cc=${c.cc}&l=english`), c.cc)), 800);
await pool(COUNTRIES.filter((c) => c.spotify), 2, (c) => tryAdd(`music ${c.cc}`, items, async () => kworbTop(await get(`https://kworb.net/spotify/country/${c.cc}_daily.html`, 'text'), c.cc)), 1500);
// trending videos per country (YouTube Data API: free key, 1 quota unit a call; countries YouTube does not cover answer
// 400 and are skipped quietly)
const YT = process.env.YOUTUBE_API_KEY;
if (!YT) errors.push('videos: YOUTUBE_API_KEY not set, skipped');
else {
  let unsupported = 0;
  await pool(COUNTRIES, 4, async (c) => {
    try { items.push(...ytTrending(await get(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&maxResults=25&regionCode=${c.cc.toUpperCase()}&key=${YT}`), c.cc)); }
    catch (e) { if (/HTTP 400|HTTP 404/.test((e as Error).message)) unsupported++; else errors.push(`videos ${c.cc}: ${(e as Error).message}`); }
  }, 250);
  if (unsupported) console.log(`videos: ${unsupported} countries not covered by YouTube trending`);
}
// Wikipedia publishes a day's most-read list the next day: read yesterday's
// (a run late at night UTC can be before that list is out: then the day before is used)
for (const lang of WIKI_LANGS) {
  await tryAdd(`wiki ${lang}`, items, async () => {
    for (const back of [1, 2]) {
      const [y, m, d] = new Date(Date.now() - back * 86400_000).toISOString().slice(0, 10).split('-');
      try { return wikiTop(await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${lang}.wikipedia/all-access/${y}/${m}/${d}`), lang, 15); }
      catch (e) { if (back === 2 || !/HTTP 404/.test((e as Error).message)) throw e; }
    }
    return [];
  });
  await sleep(300);
}
await tryAdd('ai models', items, async () => hfTrending(await get('https://huggingface.co/api/models?sort=trendingScore&limit=30')));
const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
await tryAdd('github', items, async () => ghRising(await get(`https://api.github.com/search/repositories?q=created:%3E${weekAgo}&sort=stars&order=desc&per_page=30`, 'json', process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {})));
await tryAdd('launches', items, async () => phFeed(await get('https://www.producthunt.com/feed', 'text')));

// US startups raising money: the last few days' new Form D filings, each read for industry and amount (SEC asks for
// a named user agent and at most 10 requests a second)
const raises: Raise[] = [];
if (!SEC_UA) errors.push('form D: SEC_USER_AGENT not set, skipped');
else {
  try {
    const have = new Set(prev.raises.map((r) => r.adsh));
    const hits: ReturnType<typeof formdHits> = [];
    for (let from = 0; from < 10000; from += 100) {
      const j = await get(`https://efts.sec.gov/LATEST/search-index?q=%22%22&forms=D&dateRange=custom&startdt=${fdFrom}&enddt=${fdTo}&from=${from}`, 'json', { 'user-agent': SEC_UA });
      hits.push(...formdHits(j));
      if ((j?.hits?.hits?.length ?? 0) < 100) break;
      await sleep(300);
    }
    for (const h of hits.filter((x) => !have.has(x.adsh)).slice(0, 8000)) {
      try {
        const xml = await get(`https://www.sec.gov/Archives/edgar/data/${h.cik}/${h.adsh.replace(/-/g, '')}/primary_doc.xml`, 'text', { 'user-agent': SEC_UA });
        const r = formdDoc(xml, h); if (r) raises.push(r);
      } catch (e) { errors.push(`form D ${h.adsh}: ${(e as Error).message}`); }
      await sleep(110); // SEC allows 10 requests a second
    }
  } catch (e) { errors.push(`form D search: ${(e as Error).message}`); }
}

// ban watch: one Google News search per country in its own language (slowly: Google rate-limits), and US recalls
const news: News[] = [];
for (const f of BAN_FEEDS) {
  try { news.push(...gnewsItems(await get(banUrl(f), 'text'), f.cc)); } catch (e) { errors.push(`bans ${f.cc}: ${(e as Error).message}`); }
  await sleep(6000);
}
const asNews = (ev: { id: string; title: string; url?: string; t: number }[], source: string): News[] => ev.filter((e) => e.title && Number.isFinite(e.t)).map((e) => ({ id: e.id, cc: 'us', title: e.title, url: e.url ?? '', source, date: new Date(e.t).toISOString().slice(0, 10), kind: 'recall' as const }));
try { news.push(...asNews(cpsc(await get(`https://www.saferproducts.gov/RestWebServices/Recall?format=json&RecallDateStart=${new Date(Date.now() - 14 * 86400_000).toISOString().slice(0, 10)}`)), 'CPSC')); } catch (e) { errors.push(`recalls CPSC: ${(e as Error).message}`); }
try { news.push(...asNews(fda(await get('https://api.fda.gov/food/enforcement.json?limit=15&sort=report_date:desc')), 'FDA')); } catch (e) { errors.push(`recalls FDA: ${(e as Error).message}`); }

let db = mergeNight(prev, items, today);
db = addNews(db, news, today);

// economy snapshot per country (World Bank, yearly figures: one call per indicator covers every country)
{
  const econ: TrendDb['econ'] = { ...(db.econ ?? {}) };
  for (const ind of ECON) {
    try { for (const [cc, v] of Object.entries(parseWb(await get(`https://api.worldbank.org/v2/country/all/indicator/${ind.code}?format=json&mrv=1&per_page=400`)))) econ[cc] = { ...(econ[cc] ?? {}), [ind.key]: v }; }
    catch (e) { errors.push(`economy ${ind.label}: ${(e as Error).message}`); }
    await sleep(500);
  }
  db.econ = econ;
}
// public mood per country: consumer confidence (OECD, Eurostat), party polls (Wikipedia, slowly: it rate-limits),
// leader approval implied by Kalshi markets, election odds (Polymarket). Each part that fails keeps last time's value.
{
  const mood: Record<string, Mood> = JSON.parse(JSON.stringify(db.mood ?? {}));
  const put = (cc: string, k: keyof Mood, v: any) => { mood[cc] = { ...(mood[cc] ?? {}), [k]: v }; };
  // OECD limits requests per address and GitHub runners share addresses: up to 4 tries a minute apart
  for (let i = 0; i < 4; i++) {
    try { for (const [cc, v] of Object.entries(parseOecdCci(await get('https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_STES@DF_CLI,4.1/.M.CCICP.IX._Z.AA.IX._Z.H?startPeriod=' + new Date(Date.now() - 200 * 86400_000).toISOString().slice(0, 7) + '&dimensionAtObservation=AllDimensions&format=csvfilewithlabels', 'text')))) put(cc, 'cci', v); break; }
    catch (e) {
      if (i < 3) { console.log(`OECD: ${(e as Error).message}, waiting a minute`); await sleep(60_000); continue; }
      // OECD refuses GitHub's servers: the DBnomics mirror of the same series (can be months behind; the month is shown)
      try {
        const fb = parseDbnomicsCci(await get('https://api.db.nomics.world/v22/series/OECD/DSD_STES@DF_CLI?dimensions=%7B%22MEASURE%22%3A%5B%22CCICP%22%5D%7D&observations=1&limit=100'));
        for (const [cc, v] of Object.entries(fb)) if (!mood[cc]?.cci || mood[cc].cci!.period < v.period) put(cc, 'cci', v);
        console.log(`consumer confidence: OECD refused, ${Object.keys(fb).length} countries from DBnomics`);
      } catch (e2) { errors.push(`consumer confidence OECD: ${(e as Error).message}; DBnomics: ${(e2 as Error).message}`); }
    }
  }
  try { for (const [cc, v] of Object.entries(parseOwidTrust(await get('https://ourworldindata.org/grapher/oecd-average-trust-in-governments.csv?useColumnShortNames=true', 'text')))) put(cc, 'trust', v); }
  catch (e) { errors.push(`trust in government: ${(e as Error).message}`); }
  try { for (const [cc, v] of Object.entries(parseEurostatCci(await get('https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ei_bsco_m?indic=BS-CSMCI&s_adj=SA&lastTimePeriod=2&format=JSON')))) put(cc, 'euCci', v); }
  catch (e) { errors.push(`consumer confidence Eurostat: ${(e as Error).message}`); }
  // Wikipedia pages: party polls and leader approval (one fetch per page; Japan's page has both). Wikipedia sometimes
  // stops answering for a while: pages that failed get a second pass after a 2-minute pause
  const jobs = new Map<string, { poll?: string; approval?: string }>();
  for (const [cc, page] of Object.entries(POLL_PAGES)) jobs.set(page, { ...jobs.get(page), poll: cc });
  for (const [cc, page] of Object.entries(APPROVAL_PAGES)) jobs.set(page, { ...jobs.get(page), approval: cc });
  let todo = [...jobs.entries()];
  for (let pass = 0; pass < 2 && todo.length; pass++) {
    if (pass) { console.log(`wikipedia: ${todo.length} pages to try again`); await sleep(120_000); }
    const failed: typeof todo = [];
    for (const [page, job] of todo) {
      const who = job.poll ?? job.approval;
      try {
        const j = await get(`https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=text&format=json&formatversion=2&redirects=1`, 'json', { 'user-agent': 'trade-desk-research/0.1 (personal research project)' });
        if (j?.error) { errors.push(`polls ${who}: page not found`); continue; }
        const html = String(j?.parse?.text ?? '');
        if (job.poll) put(job.poll, 'poll', parseWikiPolls(html, page, POLL_MIN_TWO.has(job.poll) ? 2 : 3) ?? { page, unreadable: true });
        if (job.approval) { const a = parseWikiApproval(html, page); if (a) put(job.approval, 'approval', [a]); else { delete mood[job.approval]?.approval; errors.push(`approval ${job.approval}: no current table`); } }
      } catch (e) { if (pass) errors.push(`polls ${who}: ${(e as Error).message}`); else failed.push([page, job]); }
      await sleep(3000);
    }
    todo = failed;
  }
  for (const a of APPROVAL_SERIES) {
    try {
      const ev = parseKalshiEvents(await get(`https://external-api.kalshi.com/trade-api/v2/events?series_ticker=${a.series}&status=open&with_nested_markets=true&limit=3`))[0];
      if (ev) { const b = kalshiBoard(ev, { group: 'Rates', series: a.series, name: a.leader }); const pct = approvalOf(ev, b.median ?? b.likeliest); if (pct) put(a.cc, 'approval', [{ leader: a.leader, pct, src: 'Kalshi market', url: b.url, closes: b.closes ?? '' }]); }
    } catch (e) { errors.push(`approval ${a.cc}: ${(e as Error).message}`); }
  }
  try {
    const evs = (await get('https://gamma-api.polymarket.com/events?closed=false&active=true&tag_slug=elections&order=volume24hr&ascending=false&limit=100')) as any[];
    const by: Record<string, NonNullable<ReturnType<typeof electionOf>>[]> = {};
    for (const e of evs ?? []) { const cc = electionCountry(String(e?.title ?? '')); const x = cc ? electionOf(e) : null; if (cc && x) (by[cc] ??= []).push(x); }
    for (const cc of Object.keys(mood)) delete mood[cc].elections;
    for (const [cc, xs] of Object.entries(by)) put(cc, 'elections', xs.slice(0, 4));
  } catch (e) { errors.push(`election odds: ${(e as Error).message}`); }
  db.mood = mood;
}
// public holidays for the next 60 days (Nager.Date: ~120 of our countries)
try {
  const have = new Set(((await get('https://date.nager.at/api/v3/AvailableCountries')) as any[]).map((c) => String(c.countryCode).toLowerCase()));
  const holidays: Record<string, ReturnType<typeof parseNager>> = {};
  const years = [...new Set([today.slice(0, 4), new Date(Date.now() + 60 * 86400_000).toISOString().slice(0, 4)])];
  await pool(COUNTRIES.filter((c) => have.has(c.cc)), 3, async (c) => {
    try { holidays[c.cc] = (await Promise.all(years.map(async (y) => parseNager(await get(`https://date.nager.at/api/v3/PublicHolidays/${y}/${c.cc.toUpperCase()}`), today)))).flat(); }
    catch (e) { errors.push(`holidays ${c.cc}: ${(e as Error).message}`); }
  }, 200);
  db.holidays = holidays;
} catch (e) { errors.push(`holidays: ${(e as Error).message}`); }

// app categories (for the Charts tab's category mix): Apple's lookup, 150 apps a call, for apps that have none yet; apps
// missing from the US store are looked up again in a country where they chart. Paced: Apple allows ~20 calls a minute.
{
  const need = Object.values(db.items).filter((r) => (r.src === 'apps-free' || r.src === 'apps-paid') && !r.genre);
  const ids = (rs: typeof need) => rs.map((r) => r.id.replace('apple:', ''));
  let calls = 0;
  const lookup = async (rs: typeof need, cc?: string) => {
    for (let i = 0; i < rs.length && calls < 80; i += 150) {
      calls++;
      try { const g = itunesGenres(await get(`https://itunes.apple.com/lookup?id=${ids(rs.slice(i, i + 150)).join(',')}${cc ? `&country=${cc}` : ''}`)); for (const r of rs.slice(i, i + 150)) if (g[r.id]) r.genre = g[r.id]; }
      catch (e) { errors.push(`app categories${cc ? ` ${cc}` : ''}: ${(e as Error).message}`); }
      await sleep(3200);
    }
  };
  await lookup(need);
  const left = need.filter((r) => !r.genre), byCc = new Map<string, typeof need>();
  for (const r of left) { const cc = Object.keys(r.seen)[0]; byCc.set(cc, [...(byCc.get(cc) ?? []), r]); }
  for (const [cc, rs] of [...byCc.entries()].sort((a, b) => b[1].length - a[1].length)) await lookup(rs, cc);
  console.log(`app categories: ${need.filter((r) => r.genre).length} of ${need.length} found (${calls} lookups)`);
}
db = addRaises(db, raises);
db = prune(db, today);
// Wikipedia's lists churn every day: keep those records 30 days, not 120, so the file stays small
const cut30 = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
for (const [k, r] of Object.entries(db.items)) if (r.src === 'wiki' && !Object.values(r.seen).some((s) => s.last >= cut30)) delete db.items[k];
db.errors = errors.slice(0, 60);
db.built = new Date().toISOString(); // a second run on the same day is a new version for the site's caches
writeFileSync(OUT, JSON.stringify(db));
console.log(`${today}: ${items.length} list entries, ${news.length} ban / recall headlines, ${Object.keys(db.items).length} records, ${raises.length} new raises (${raises.filter((r) => !r.fund).length} companies), ${errors.length} errors, ${(JSON.stringify(db).length / 1024).toFixed(0)} KB`);
if (errors.length) console.log(errors.slice(0, 20).join('\n'));
