// The custom sidebar: reorder pages and sections, rename sections; the default never changes, and pages added to the
// desk later appear in a custom sidebar by themselves.
import { describe, expect, it } from 'vitest';
import { activeNav, copyGroups, moveGroup, movePage, renameGroup, resolveNav, type NavGroup } from '../src/lib/navlayout';

const D: NavGroup[] = [{ id: 'today', label: 'Today', pages: ['home', 'news', 'cal'] }, { id: 'alt', label: 'Alt data', pages: ['trends', 'patents'] }, { id: 'journal', label: 'Journal', pages: ['journal', 'essay'] }];

describe('custom sidebar', () => {
  it('shows the default until a custom one is chosen, and the default is never changed', () => {
    expect(activeNav({ use: 'default', custom: null }, D)).toEqual(D);
    const c = movePage(copyGroups(D), 'today', 'cal', -1);
    expect(activeNav({ use: 'default', custom: c }, D)[0].pages).toEqual(['home', 'news', 'cal']);
    expect(activeNav({ use: 'custom', custom: c }, D)[0].pages).toEqual(['home', 'cal', 'news']);
    expect(D[0].pages).toEqual(['home', 'news', 'cal']);
  });
  it('moves pages and sections up and down, not past the ends', () => {
    let c = copyGroups(D);
    c = movePage(c, 'today', 'home', -1); expect(c[0].pages[0]).toBe('home');
    c = moveGroup(c, 'journal', -1); c = moveGroup(c, 'journal', -1); c = moveGroup(c, 'journal', -1);
    expect(c.map((g) => g.id)).toEqual(['journal', 'today', 'alt']);
  });
  it('renames sections; an empty name keeps the section', () => {
    const c = renameGroup(copyGroups(D), 'alt', 'Research');
    expect(c[1].label).toBe('Research');
    expect(resolveNav(renameGroup(c, 'alt', ''), D)[1]).toMatchObject({ id: 'alt', label: '' });
  });
  it('keeps up with the desk: new pages appear in their section, removed pages and sections drop out', () => {
    const old: NavGroup[] = [{ id: 'journal', label: 'Mine', pages: ['essay', 'journal', 'gone'] }, { id: 'today', label: 'Today', pages: ['news', 'home'] }, { id: 'retired', label: 'Old', pages: ['x'] }];
    const r = resolveNav(old, D);
    expect(r.map((g) => g.id)).toEqual(['journal', 'today', 'alt']);
    expect(r[0]).toEqual({ id: 'journal', label: 'Mine', pages: ['essay', 'journal'] });
    expect(r[1].pages).toEqual(['news', 'home', 'cal']);
    expect(r[2].pages).toEqual(['trends', 'patents']);
  });
});
