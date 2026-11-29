// Edelman Trust Barometer: "I trust government to do what is right" (9-point scale, top 4 box), general population,
// 28 countries. Entered by hand once a year from the published report (Edelman's site refuses automated downloads), so
// countries the OECD trust data misses (China, India, Saudi Arabia, UAE, Singapore...) are covered. A different survey
// and question from the OECD figures: shown separately, never mixed. Taiwan and Hong Kong are not surveyed.
// TODO each January: copy the new edition's "Percent who say I trust government" chart here and update EDITION.

export const EDELMAN_EDITION = {
  year: 2026,
  source: '2026 Edelman Trust Barometer, Global report, p. 52 ("I trust government to do what is right")',
  url: 'https://www.edelman.com/sites/g/files/aatuss191/files/jp/2026-05/2026%20Edelman%20Trust%20Barometer%20Japan%20and%20Global%20Report.pdf',
};

/** Percent who trust their government, by country code (2026 edition, checked against the report 2026-11-29). */
export const EDELMAN_GOV: Record<string, number> = {
  sa: 89, cn: 86, ae: 86, sg: 76, in: 75, my: 72, id: 68, ng: 59, se: 59, nl: 57, th: 57, au: 53, ca: 52, kr: 50,
  ar: 47, ke: 47, br: 45, ie: 43, mx: 43, de: 42, it: 41, us: 39, jp: 37, gb: 36, es: 35, co: 34, za: 33, fr: 30,
};

export interface EdelmanTrust { v: number; year: number; source: string; url: string }
export const edelmanTrust = (cc: string): EdelmanTrust | null =>
  EDELMAN_GOV[cc] == null ? null : { v: EDELMAN_GOV[cc], year: EDELMAN_EDITION.year, source: EDELMAN_EDITION.source, url: EDELMAN_EDITION.url };
