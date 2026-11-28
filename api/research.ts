// GET /api/research?fn=names|earnings|company-news|company|feed|distress&...  One function for the research endpoints, because Vercel's
// Hobby plan allows at most 12 serverless functions per deployment.
import { GET as names } from './_lib/research/names.js';
import { GET as earnings } from './_lib/research/earnings.js';
import { GET as companyNews } from './_lib/research/company-news.js';
import { GET as company } from './_lib/research/company.js';
import { GET as feed } from './_lib/research/feed.js';
import { GET as prints } from './_lib/research/prints.js';
import { GET as webull } from './_lib/research/webull.js';
import { GET as discord } from './_lib/research/discord.js';
import { GET as info } from './_lib/research/info.js';
import { GET as congress } from './_lib/research/congress.js';
import { POST as csvmap } from './_lib/research/csvmap.js';
import { GET as premarket } from './_lib/research/premarket.js';
import { GET as morning } from './_lib/research/morning.js';
import { GET as gamma } from './_lib/research/gamma.js';
import { GET as webullOrdersGet, POST as webullOrderPost } from './_lib/research/webull-order.js';
import { GET as insider } from './_lib/research/insider.js';
import { filingbrief } from './_lib/research/filingbrief.js';
import { bankhedge, banksearch } from './_lib/research/banks.js';
import { riskpanel } from './_lib/research/riskpanel.js';
import { agencies, agencysum } from './_lib/research/agencies.js';
import { cdsholders } from './_lib/research/cdsholders.js';
import { spv } from './_lib/research/spv.js';
import { GET as polymarket } from './_lib/research/polymarket.js';
import { GET as agents } from './_lib/research/agents.js';
import { GET as kronos } from './_lib/research/kronos.js';
import { GET as econOdds } from './_lib/research/odds.js';
import { SMART_ROUTES } from './_lib/research/smart.js';
import { GET as eventcal } from './_lib/research/eventcal.js';
import { GET as status } from './_lib/research/status.js';
import { GET as distress } from './_lib/research/distress.js';
import { GET as credit } from './_lib/research/credit.js';
import { GET as daycases } from './_lib/research/daycases.js';
import { GET as lookup } from './_lib/research/lookup.js';
import { GET as bars } from './_lib/research/bars.js';
import { GET as earnmoves } from './_lib/research/earnmoves.js';
import { POST as notifyTest } from './_lib/research/notify-test.js';
import { POST as linkread } from './_lib/research/linkread.js';
import { essayai, range as essayRange } from './_lib/research/essay.js';
import { lot, teslareg } from './_lib/research/tesla.js';
import { airhist, altdata, pricebasket, stocktwits, wikiviews } from './_lib/research/altdata.js';
import { air, econ, jets, wx } from './_lib/research/realecon.js';
import { plumb, plumbmkt } from './_lib/research/plumbing.js';
import { consensus, intel, intelcalls, intelguide } from './_lib/research/intel.js';
import { patentabstract, patentnotes, patentradar, patentrollout, patents, patentwatch } from './_lib/research/patents.js';
import { macroextra } from './_lib/research/macroextra.js';
import { MARKET_ROUTES } from './_lib/research/markets.js';
import { cmap } from './_lib/research/cmap.js';
import { wmon } from './_lib/research/wmon.js';
import { cds } from './_lib/research/cds.js';
import { cdsactivity } from './_lib/research/cdsactivity.js';
import { cryptoderiv } from './_lib/research/cryptoderiv.js';
import { trends } from './_lib/research/trends.js';
import { oddsboard } from './_lib/research/oddsboard.js';
import { credit2, credlook } from './_lib/research/credit2.js';
import { xasset } from './_lib/research/xasset.js';
import { qlevents, qlfeeds, qlimpmove, quantlab } from './_lib/research/quantlab.js';
import { GET as tearsheet, fundseriesRoute } from './_lib/research/tearsheet.js';
import { GET as tape } from './_lib/research/tape.js';
import { btcnet, hisi, hours, housing, reactions, transcript, trending } from './_lib/research/extras.js';
import { halts, idxmovers, optactive, perps, pulse, rates, world } from './_lib/research/worldmkt.js';
import { global, globalnews, tickernews } from './_lib/research/global.js';
import { cached, json, markFresh } from './_lib/core.js';
import { denyPrivate } from './_lib/private.js';
import { finnhubCryptoNews, finnhubMetrics, finnhubRecs, frameCheck, xOembed } from './_lib/adapters.js';
import { SYMBOL_RE } from './_lib/core.js';

async function fundamentals(req: Request): Promise<Response> {
  const sym = (new URL(req.url).searchParams.get('symbol') ?? '').toUpperCase();
  if (!SYMBOL_RE.test(sym)) return json({ error: 'bad symbol' }, { status: 400 });
  const errors: Record<string, string> = {};
  const [metric, recs] = await Promise.all([
    cached(`metric:${sym}`, 12 * 3600, () => finnhubMetrics(sym)).then((r) => r.val).catch((e) => { errors.metrics = e.message; return null; }),
    cached(`recs:${sym}`, 12 * 3600, () => finnhubRecs(sym)).then((r) => r.val).catch((e) => { errors.recs = e.message; return []; }),
  ]);
  return json({ sym, metric, recs, errors, source: 'Finnhub basic financials + recommendation trends', asOf: Date.now() }, { sMaxAge: metric ? 6 * 3600 : 60 });
}
async function xEmbed(req: Request): Promise<Response> {
  const url = new URL(req.url).searchParams.get('url') ?? '';
  if (!/^https:\/\/(x|twitter)\.com\/[\w/]+/i.test(url)) return json({ error: 'paste an x.com post or profile link' }, { status: 400 });
  try {
    const v = (await cached(`x:${url}`, 3600, () => xOembed(url))).val;
    // only X's own markup (a blockquote or timeline anchor); scripts are loaded separately from platform.twitter.com
    if (!/^\s*<(blockquote|a) class="twitter-/.test(v.html) || /<script/i.test(v.html)) return json({ error: 'unexpected embed markup from X' }, { status: 502 });
    // any site-relative link (cashtags, hashtags) must point at X, not at the desk
    return json({ ...v, html: v.html.replace(/href="\//g, 'href="https://x.com/') }, { sMaxAge: 3600 });
  }
  catch (e) { return json({ error: (e as Error).message }, { status: 502 }); }
}
import { keywordSentiment } from '../shared/news.js';

async function cryptoNews(): Promise<Response> {
  try {
    const { val } = await cached('fh:crypto', 600, finnhubCryptoNews);
    return json({ items: val.slice(0, 60).map((n) => ({ id: n.id, t: n.t, title: n.headline, src: n.source, url: n.url, sentiment: keywordSentiment(n.headline) })), asOf: Date.now() }, { sMaxAge: 300 });
  } catch (e) { return json({ items: [], error: (e as Error).message }, { status: 502 }); }
}
async function frame(req: Request): Promise<Response> {
  const url = new URL(req.url).searchParams.get('url') ?? '';
  if (!/^https?:\/\/[^\s]+$/i.test(url)) return json({ error: 'url required' }, { status: 400 });
  try { return json((await cached(`frame:${url}`, 3600, () => frameCheck(url))).val, { sMaxAge: 3600 }); }
  catch (e) { return json({ embeddable: false, reason: (e as Error).message, finalUrl: url }); }
}

// Reading a 10-K + one Gemini call can take ~20-40 s the first time (cached after that)
export const maxDuration = 60;

const ROUTES: Record<string, (req: Request) => Promise<Response>> = { spv, cdsholders, agencies, agencysum, riskpanel, bankhedge, banksearch, filingbrief, patents, patentradar, patentwatch, patentrollout, patentabstract, patentnotes, deskcheck: async (req) => denyPrivate(req) ?? json({ ok: true }), names, earnings, 'company-news': companyNews, company, feed, 'crypto-news': () => cryptoNews(), frame, fundamentals, x: xEmbed, webull, discord, info, congress, premarket: () => premarket(), morning, gamma, 'webull-orders': webullOrdersGet, insider, polymarket, agents, kronos, 'econ-odds': () => econOdds(), eventcal, status, distress, credit, daycases: () => daycases(), lookup, bars, earnmoves, tearsheet, tape, prints, hours: () => hours(), housing: () => housing(), btcnet: () => btcnet(), hisi: () => hisi(), reactions, world, halts: () => halts(), idxmovers, transcript, optactive: () => optactive(), trending: () => trending(), global: () => global(), globalnews: () => globalnews(), fundseries: fundseriesRoute, tickernews, rates: () => rates(), perps: () => perps(), pulse: () => pulse(), range: essayRange, teslareg, lot, altdata, wikiviews, stocktwits, pricebasket: () => pricebasket(), air: () => air(), airhist: () => airhist(), jets, econ: () => econ(), wx: () => wx(), plumb, plumbmkt: () => plumbmkt(), intel, intelcalls, intelguide, consensus, quantlab, qlevents, qlfeeds, qlimpmove, macroextra: () => macroextra(), cmap: () => cmap(), wmon: () => wmon(), cds, cdsactivity: () => cdsactivity(), cryptoderiv: () => cryptoderiv(), trends, oddsboard: () => oddsboard(), credit2: () => credit2(), credlook, xasset: () => xasset(), ...SMART_ROUTES, ...MARKET_ROUTES };
export async function GET(req: Request): Promise<Response> {
  markFresh(req);
  const fn = new URL(req.url).searchParams.get('fn') ?? '';
  const h = ROUTES[fn];
  return h ? h(req) : json({ error: `unknown fn; use one of ${Object.keys(ROUTES).join(', ')}` }, { status: 404 });
}

const POSTS: Record<string, (req: Request) => Promise<Response>> = { csvmap, 'webull-order': webullOrderPost, 'notify-test': notifyTest, linkread, essayai };
export async function POST(req: Request): Promise<Response> {
  const fn = new URL(req.url).searchParams.get('fn') ?? '';
  const h = POSTS[fn];
  return h ? h(req) : json({ error: `unknown POST fn; use one of ${Object.keys(POSTS).join(', ')}` }, { status: 404 });
}
