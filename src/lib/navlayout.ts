// A custom sidebar next to the default one: the user reorders pages within a section, reorders sections and renames
// them. The default never changes; switching back to it is one click. Pages added to the desk later appear in a custom
// sidebar by themselves (at the end of their usual section), and pages that no longer exist drop out. Pure + tested.

export interface NavGroup<P extends string = string, G extends string = string> { id: G; label: string; pages: P[] }
export interface NavLayout<P extends string = string, G extends string = string> { use: 'default' | 'custom'; custom: NavGroup<P, G>[] | null }

export const copyGroups = <P extends string, G extends string>(gs: readonly NavGroup<P, G>[]): NavGroup<P, G>[] => gs.map((g) => ({ ...g, pages: [...g.pages] }));

/** The custom sidebar brought up to date with the desk's pages: unknown pages and sections removed, missing ones added. */
export function resolveNav<P extends string, G extends string>(custom: NavGroup<P, G>[], defaults: readonly NavGroup<P, G>[]): NavGroup<P, G>[] {
  const known = new Set(defaults.flatMap((g) => g.pages)), byId = new Map(defaults.map((g) => [g.id, g]));
  const seen = new Set<P>();
  const out = custom.filter((g) => byId.has(g.id)).map((g) => ({ id: g.id, label: g.label, pages: g.pages.filter((p) => known.has(p) && !seen.has(p) && (seen.add(p), true)) }));
  for (const d of defaults) {
    let g = out.find((x) => x.id === d.id);
    if (!g) { g = { id: d.id, label: d.label, pages: [] }; out.push(g); }
    for (const p of d.pages) if (!seen.has(p)) { g.pages.push(p); seen.add(p); }
  }
  return out;
}

/** The sidebar to show: the default, or the custom one (brought up to date). */
export const activeNav = <P extends string, G extends string>(l: NavLayout<P, G>, defaults: readonly NavGroup<P, G>[]): NavGroup<P, G>[] =>
  l.use === 'custom' && l.custom ? resolveNav(l.custom, defaults) : copyGroups(defaults);

const swap = <T,>(xs: T[], i: number, j: number) => { if (j < 0 || j >= xs.length) return xs; const c = [...xs]; [c[i], c[j]] = [c[j], c[i]]; return c; };
/** Move a page one place up (-1) or down (+1) within its section. */
export const movePage = <P extends string, G extends string>(gs: NavGroup<P, G>[], gid: G, page: P, dir: -1 | 1) =>
  gs.map((g) => (g.id === gid ? { ...g, pages: swap(g.pages, g.pages.indexOf(page), g.pages.indexOf(page) + dir) } : g));
/** Move a whole section one place up or down. */
export const moveGroup = <P extends string, G extends string>(gs: NavGroup<P, G>[], gid: G, dir: -1 | 1) => { const i = gs.findIndex((g) => g.id === gid); return i < 0 ? gs : swap(gs, i, i + dir); };
/** Rename a section (an empty name shows the default name). */
export const renameGroup = <P extends string, G extends string>(gs: NavGroup<P, G>[], gid: G, label: string) => gs.map((g) => (g.id === gid ? { ...g, label: label.slice(0, 24) } : g));
