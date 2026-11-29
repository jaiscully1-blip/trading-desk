// Real responses (2026-11-27) from Apple, Wikimedia, Steam, Kworb, Hugging Face, GitHub, SEC EDGAR and Product Hunt.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addRaises, appleTop, emptyDb, formdDoc, formdHits, ghRising, hfTrending, kworbTop, mergeNight, phFeed, prune, spreading, steamTop, wikiTop, type Item } from '../shared/globaltrends';

const fx = (f: string) => readFileSync(new URL(`./fixtures/gt/${f}`, import.meta.url), 'utf8');
const js = (f: string) => JSON.parse(fx(f));

describe('global trends: sources', () => {
  it('reads Apple top apps per country', () => {
    const a = appleTop(js('apple-kr.json'), 'kr', 'apps-free');
    expect(a.length).toBe(25);
    expect(a[0]).toMatchObject({ src: 'apps-free', where: 'kr', id: 'apple:6795790129', rank: 1, by: 'Pickle Company' });
  });
  it('reads Wikipedia top pages, dropping the front page and search pages', () => {
    const w = wikiTop(js('wiki-ko.json'), 'ko');
    expect(w[0].name).toBe('문화방송');
    expect(w.some((x) => /대문|검색/.test(x.name))).toBe(false);
    expect(w.every((x) => x.where === 'wiki:ko')).toBe(true);
    const en = wikiTop(js('wiki-en.json'), 'en');
    expect(en.some((x) => x.name === 'Main Page')).toBe(false);
  });
  it('reads Steam top sellers and Kworb Spotify charts', () => {
    const s = steamTop(js('steam-kr.json'), 'kr');
    expect(s[0]).toMatchObject({ id: 'steam:4435490', rank: 1 });
    const m = kworbTop(fx('kworb-kr.html'), 'kr');
    expect(m[0]).toMatchObject({ name: 'NEON', by: 'A2O', id: 'spotify:5PvLNQRNRj61y3CU4SFIY4', rank: 1 });
    expect(m.length).toBe(50);
  });
  it('reads Hugging Face, GitHub and Product Hunt (global lists)', () => {
    expect(hfTrending(js('hf.json'))[0]).toMatchObject({ id: 'hf:thinkingmachines/Inkling-2-Mini', where: 'world' });
    expect(ghRising(js('gh.json'))[0]).toMatchObject({ name: 'Marvisak/VIctory', where: 'world' });
    const p = phFeed(fx('ph.xml'));
    expect(p[0]).toMatchObject({ id: 'ph:1330866', name: 'Transept AI' });
    expect(p[0].note).toMatch(/^Translate your book/);
  });
  it('reads Form D: new filings only, then industry and amounts from the filing', () => {
    const h = formdHits(js('formd.json'));
    expect(h.length).toBeGreaterThan(0);
    expect(h.every((x) => /^\d+$/.test(x.cik))).toBe(true);
    const d = formdDoc(fx('formd-doc.xml'), { adsh: '0002166928-26-000001', cik: '2166928', date: '2026-11-25' })!;
    expect(d).toMatchObject({ name: 'Jerico Music LLC', industry: 'Other Technology', state: 'TX', offering: 350000, sold: 25000, yearInc: '2021', fund: false });
    const veh = formdDoc(fx('formd-doc.xml').replace('Jerico Music LLC', 'RHP Partners III REIT Sub 5, LLC'), { adsh: 'x', cik: '1', date: '2026-11-25' })!;
    expect(veh.fund).toBe(true); // an investment vehicle, not a startup
    const old = formdDoc(fx('formd-doc.xml').replace(/<yearOfInc>[\s\S]*?<\/yearOfInc>/, '<yearOfInc><overFiveYears>true</overFiveYears></yearOfInc>'), { adsh: 'y', cik: '1', date: '2026-11-25' })!;
    expect(old.yearInc).toBe(''); // older than five years: no year, and none taken from elsewhere in the filing
  });
});

describe('global trends: database', () => {
  const it1 = (where: string, rank: number, id = 'apple:1'): Item => ({ src: 'apps-free', where, id, name: 'Pickle', rank });
  it('keeps first / last seen per country and spots a spread', () => {
    let db = mergeNight(emptyDb(), [it1('kr', 5), it1('us', 1, 'apple:other')], '2026-11-01'); // the US is collected from night one
    db = mergeNight(db, [it1('kr', 2)], '2026-11-02');
    db = mergeNight(db, [it1('kr', 1), it1('us', 40)], '2026-11-20');
    const s = db.items['apple:1'].seen;
    expect(s.kr).toMatchObject({ first: '2026-11-01', last: '2026-11-20', days: 3, best: 1 });
    expect(s.us).toMatchObject({ first: '2026-11-20', days: 1, best: 40 });
    const sp = spreading(db);
    expect(sp[0]).toMatchObject({ origin: 'kr', originFirst: '2026-11-01', later: [{ where: 'us', first: '2026-11-20', best: 40 }] });
  });
  it('the first night shows no spread (everything starts the same day)', () => {
    const db = mergeNight(emptyDb(), [it1('kr', 1), it1('us', 3)], '2026-11-27');
    expect(spreading(db)).toEqual([]);
  });
  it('the same night twice does not double count', () => {
    let db = mergeNight(emptyDb(), [it1('kr', 5)], '2026-11-01');
    db = mergeNight(db, [it1('kr', 3)], '2026-11-01');
    expect(db.items['apple:1'].seen.kr).toMatchObject({ days: 1, best: 3, r: [['2026-11-01', 3]] });
  });
  it('prunes things not seen for a long time, and old raises', () => {
    let db = mergeNight(emptyDb(), [it1('kr', 1)], '2026-01-01');
    db = addRaises(db, [{ adsh: 'a', cik: '1', name: 'X', industry: '', state: '', offering: null, sold: null, yearInc: '', date: '2026-01-01', fund: false }]);
    db = prune(db, '2026-11-27');
    expect(Object.keys(db.items)).toHaveLength(0);
    expect(db.raises).toHaveLength(0);
  });
});

describe('global trends: page summary', () => {
  const night = (db: ReturnType<typeof emptyDb>, date: string, rows: [string, string, number][]) => mergeNight(db, rows.map(([id, where, rank]) => ({ src: 'apps-free' as const, where, id, name: id, rank })), date);
  it('shows charts but no "new" while warming up, then new-this-week per country', async () => {
    const { summarize } = await import('../shared/globaltrends');
    let db = night(emptyDb(), '2026-11-01', [['a', 'kr', 1], ['b', 'us', 1]]);
    let s = summarize(db);
    expect(s.warmingUp).toBe(true);
    expect(s.countries.find((c) => c.cc === 'kr')!.now['apps-free']![0].id).toBe('a');
    expect(s.countries.every((c) => c.heat === 0)).toBe(true);
    for (const d of ['2026-11-02', '2026-11-03', '2026-11-08']) db = night(db, d, [['a', 'kr', 1], ['b', 'us', 1]]);
    db = night(db, '2026-11-10', [['a', 'kr', 2], ['b', 'us', 1], ['c', 'kr', 1], ['a', 'us', 9]]);
    s = summarize(db);
    expect(s.warmingUp).toBe(false);
    const kr = s.countries.find((c) => c.cc === 'kr')!;
    expect(kr.fresh.map((x) => x.id)).toEqual(['c']);
    expect(kr.heat).toBe(1);
    expect(s.countries.find((c) => c.cc === 'us')!.fresh.map((x) => x.id)).toEqual(['a']);
    expect(s.spreading[0]).toMatchObject({ id: 'a', origin: 'kr', originName: 'South Korea' });
    expect(kr.now['apps-free']!.find((x) => x.id === 'a')!.trend).toBe(-1); // was 1 a week earlier, now 2
    expect(s.local.map((x) => [x.id, x.cc])).toEqual([['c', 'kr'], ['b', 'us']]); // each on one country's chart only ('a' is in two)

  });
});

describe('global trends: ban watch and startup radar', () => {
  it('reads Google News headlines, splitting off the source and dropping crime stories', async () => {
    const { gnewsItems, addNews, banUrl, BAN_FEEDS } = await import('../shared/globaltrends');
    const n = gnewsItems(fx('gnews-jp.xml'), 'jp');
    expect(n.length).toBeGreaterThan(5);
    expect(n[0].title).toBe('ベトナムのたばこ規制改正｜EC販売禁止と18歳未満への販売対策');
    expect(n[0]).toMatchObject({ cc: 'jp', kind: 'ban', source: 'https://access-online.net/' });
    expect(n.some((x) => /書類送検|逮捕/.test(x.title))).toBe(false);
    const db = addNews(addNews(emptyDb(), n, '2026-11-27'), n, '2026-11-27');
    expect(db.news!.length).toBe(n.length); // the same headlines twice are kept once
    expect(banUrl(BAN_FEEDS.find((f) => f.cc === 'jp')!)).toContain('&hl=ja&gl=JP&ceid=JP:ja');
  });
  it('startup radar: companies only, by industry this week, surge only with enough history', async () => {
    const { startupRadar } = await import('../shared/globaltrends');
    const R = (date: string, industry: string, sold: number, extra: Partial<import('../shared/globaltrends').Raise> = {}) => ({ adsh: `${date}${industry}${sold}`, cik: '1', name: `${industry} ${sold}`, industry, state: 'CA', offering: sold, sold, yearInc: '2026', date, fund: false, ...extra });
    const early = Array.from({ length: 5 }, (_, i) => R(`2026-10-${String(1 + i * 7).padStart(2, '0')}`, 'Biotechnology', 1e6));
    const now = [R('2026-11-25', 'Biotechnology', 5e6), R('2026-11-26', 'Biotechnology', 2e6), R('2026-11-26', 'Biotechnology', 1e6), R('2026-11-25', 'Other Technology', 9e6), R('2026-11-25', 'Pooled Investment Fund', 50e6, { fund: true })];
    const r = startupRadar([...early, ...now], '2026-11-27');
    expect(r.warmingUp).toBe(false);
    expect(r.industries[0]).toMatchObject({ industry: 'Biotechnology', n7: 3, sold7: 8e6, surge: true });
    expect(r.industries.find((x) => x.industry === 'Pooled Investment Fund')).toBeUndefined();
    expect(r.biggest[0].name).toBe('Other Technology 9000000');
    expect(startupRadar(now, '2026-11-27').warmingUp).toBe(true);
    expect(startupRadar(now, '2026-11-27').industries.every((x) => !x.surge)).toBe(true);
  });
});

describe('global trends: adding countries later', () => {
  it('a country added later shows no false spread or "new" on its first nights', async () => {
    const { summarize, placeSince } = await import('../shared/globaltrends');
    const n = (db: ReturnType<typeof emptyDb>, date: string, rows: [string, string, number][]) => mergeNight(db, rows.map(([id, where, rank]) => ({ src: 'apps-free' as const, where, id, name: id, rank })), date);
    let db = emptyDb();
    for (const d of ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05']) db = n(db, d, [['chatgpt', 'us', 1]]);
    db = n(db, '2026-11-06', [['chatgpt', 'us', 1], ['chatgpt', 'it', 3], ['local', 'it', 1]]); // Italy added tonight
    expect(placeSince(db).it).toBe('2026-11-06');
    expect(spreading(db)).toEqual([]); // ChatGPT was already popular in Italy before collection started
    const it1 = summarize(db).countries.find((c) => c.cc === 'it')!;
    expect(it1.fresh).toEqual([]); // nothing is "new" in Italy on its first night
    for (const d of ['2026-11-07', '2026-11-08', '2026-11-09']) db = n(db, d, [['chatgpt', 'us', 1], ['chatgpt', 'it', 3], ['local', 'it', 1]]);
    db = n(db, '2026-11-10', [['chatgpt', 'us', 1], ['chatgpt', 'it', 3], ['local', 'it', 1], ['newapp', 'us', 5], ['newapp', 'it', 9]]);
    expect(summarize(db).countries.find((c) => c.cc === 'it')!.fresh.map((x) => x.id)).toEqual(['newapp']);
  });
});

describe('global trends: every two weeks', () => {
  it('"new" = first seen on the latest collection, and the change is vs the collection before', async () => {
    const { summarize } = await import('../shared/globaltrends');
    const n = (db: ReturnType<typeof emptyDb>, date: string, rows: [string, string, number][]) => mergeNight(db, rows.map(([id, where, rank]) => ({ src: 'apps-free' as const, where, id, name: id, rank })), date);
    let db = n(emptyDb(), '2026-12-01', [['a', 'jp', 5], ['b', 'jp', 1]]);
    expect(summarize(db).warmingUp).toBe(true); // one collection: nothing to compare
    db = n(db, '2026-12-15', [['a', 'jp', 2], ['b', 'jp', 1], ['c', 'jp', 3]]);
    const s = summarize(db), jp = s.countries.find((c) => c.cc === 'jp')!;
    expect(s.warmingUp).toBe(false);
    expect(jp.fresh.map((x) => x.id)).toEqual(['c']);
    expect(jp.now['apps-free']!.find((x) => x.id === 'a')!.trend).toBe(3); // 5 -> 2: climbed 3 places since Dec 1
  });
});

describe('global trends: charts', () => {
  it('reads app categories from Apple lookup, apps only', async () => {
    const { itunesGenres } = await import('../shared/globaltrends');
    expect(itunesGenres({ results: [{ wrapperType: 'software', trackId: 1, primaryGenreName: 'Productivity' }, { wrapperType: 'collection', collectionId: 2, primaryGenreName: 'Sertanejo' }] })).toEqual({ 'apple:1': 'Productivity' });
  });
  it('compiles map numbers, category mix by region and startup money by week', async () => {
    const { summarize } = await import('../shared/globaltrends');
    const n = (db: ReturnType<typeof emptyDb>, date: string, rows: [string, string, number][]) => mergeNight(db, rows.map(([id, where, rank]) => ({ src: 'apps-free' as const, where, id, name: id, rank })), date);
    let db = n(emptyDb(), '2026-12-01', [['apple:1', 'jp', 1], ['apple:1', 'us', 2], ['apple:2', 'jp', 2], ['apple:3', 'fr', 1]]);
    db.items['apple:1'].genre = 'Productivity'; db.items['apple:2'].genre = 'Games'; db.items['apple:3'].genre = 'Games';
    db = addRaises(db, [{ adsh: 'a', cik: '1', name: 'Acme Robotics Inc.', industry: 'Other Technology', state: 'CA', offering: 5e6, sold: 3e6, yearInc: '2026', date: '2026-12-02', fund: false },
      { adsh: 'b', cik: '2', name: 'Big Fund LP', industry: 'Pooled Investment Fund', state: 'NY', offering: 9e7, sold: 9e7, yearInc: '', date: '2026-12-02', fund: true }]);
    const c = summarize(db).charts;
    expect(c.map.find((x) => x.cc === 'jp')).toMatchObject({ local: 1 }); // apple:2 is only on Japan's chart
    const asia = c.mix.regions.find((r) => r.region === 'East & Southeast Asia')!;
    expect(asia).toMatchObject({ total: 2, n: { Productivity: 1, Games: 1 } });
    expect(c.mix.coverage).toBe(100);
    expect(c.money.weeks).toEqual([{ week: '2026-11-30', v: { 'Other Technology': 3e6 } }]); // the fund is left out
    expect(c.timelines.items[0]).toMatchObject({ id: 'apple:1', pts: [2] });
    expect(c.timelines.of).toEqual([3]); // jp, us, fr were collected
  });
});

describe('global trends: country snapshot', () => {
  it('reads World Bank figures for our countries only (no "World" or region aggregates)', async () => {
    const { parseWb } = await import('../shared/globaltrends');
    const g = parseWb(js('wb-gdp.json'));
    expect(g.jp).toMatchObject({ year: expect.stringMatching(/^20\d\d$/) });
    expect(Number.isFinite(g.us.v)).toBe(true);
    expect(Object.keys(g).every((k) => k.length === 2)).toBe(true);
    expect(g['1w']).toBeUndefined();
  });
  it('keeps the next 60 days of public holidays', async () => {
    const { parseNager } = await import('../shared/globaltrends');
    const h = parseNager(js('nager-jp.json'), '2026-11-01');
    expect(h.length).toBeGreaterThan(0);
    expect(h.every((x) => x.date >= '2026-11-01' && x.date <= '2026-12-31')).toBe(true);
  });
  it('reads a Yahoo chart into last price and 1-day / 1-month change', async () => {
    const { yahooQuote } = await import('../shared/globaltrends');
    const q = yahooQuote(js('yahoo-n225.json'), '^N225', 'Nikkei 225')!;
    expect(q.last).toBeGreaterThan(1000);
    expect(q.m1).not.toBeNull();
  });
});

describe('global trends: YouTube trending', () => {
  it('reads videos.list (mostPopular) into ranked video entries for the country', async () => {
    const { ytTrending } = await import('../shared/globaltrends');
    // sample in YouTube Data API v3's documented videos.list shape (no key available outside GitHub)
    const j = { kind: 'youtube#videoListResponse', items: [
      { kind: 'youtube#video', id: 'abc123def45', snippet: { title: 'Big &amp; new trailer', channelTitle: 'Studio' }, statistics: { viewCount: '2450000' } },
      { kind: 'youtube#video', id: 'zzz999yyy88', snippet: { title: 'Second', channelTitle: 'Ch' }, statistics: {} },
    ] };
    const v = ytTrending(j, 'kr');
    expect(v[0]).toMatchObject({ src: 'video', where: 'kr', id: 'yt:abc123def45', name: 'Big & new trailer', rank: 1, by: 'Studio', url: 'https://www.youtube.com/watch?v=abc123def45', note: '2.5M views' });
    expect(v[1].note).toBeUndefined();
  });
});
