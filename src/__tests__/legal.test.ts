import fs from 'fs';
import path from 'path';
import privacyRaw from '@/legal/privacy.json';
import termsRaw from '@/legal/terms.json';
import { compose, longDate, runs, type LegalDoc, type LegalSettings } from '@/legal/compose';

const S: LegalSettings = { version: '1.2', updated: '2026-12-17', publisherName: '', contactEmail: '', governingLaw: '' };
const text = (d: LegalDoc) => JSON.stringify(d).toLowerCase();

describe('legal documents', () => {
  it('have a heading and some text in every section, and no blanks left to fill in', () => {
    for (const raw of [privacyRaw, termsRaw] as LegalDoc[]) {
      expect(raw.sections.length).toBeGreaterThan(3);
      for (const s of raw.sections) {
        expect(s.heading.trim()).not.toBe('');
        expect((s.body?.length ?? 0) + (s.bullets?.length ?? 0)).toBeGreaterThan(0);
      }
      expect(JSON.stringify(raw)).not.toMatch(/\[[a-z ]*\]|TODO|lorem|\{\{/i);
    }
  });
  it('leave out publisher details that are empty, and add them when set', () => {
    const bare = compose('terms', termsRaw as LegalDoc, S);
    expect(bare.sections.map((s) => s.heading)).not.toContain('Contact');
    expect(bare.sections.map((s) => s.heading)).not.toContain('Governing law');
    expect(bare.meta).toEqual(['Version 1.2 · Updated 17 December 2026']);
    const full = compose('terms', termsRaw as LegalDoc, { ...S, publisherName: 'Acme Travel', contactEmail: 'hi@example.com', governingLaw: 'the laws of Pakistan' });
    expect(full.sections.map((s) => s.heading).slice(-2)).toEqual(['Governing law', 'Contact']);
    expect(JSON.stringify(full.sections)).toContain('Acme Travel · hi@example.com');
    expect(full.meta[1]).toBe('Published by Acme Travel');
    // the governing-law clause belongs to the terms only
    expect(compose('privacy', privacyRaw as LegalDoc, { ...S, governingLaw: 'x' }).sections.map((s) => s.heading)).not.toContain('Governing law');
  });
  it('format dates and bold runs', () => {
    expect(longDate('2026-01-05')).toBe('5 January 2026');
    expect(longDate('soon')).toBe('soon');
    expect(runs('a **b** c')).toEqual([{ t: 'a ', b: false }, { t: 'b', b: true }, { t: ' c', b: false }]);
  });
});

/**
 * The policy must name every outside service the app talks to. This reads the source, so adding a new web service
 * fails here until the policy (src/legal/privacy.json) and this table are updated together.
 */
describe('the privacy policy covers every service the app contacts', () => {
  const KNOWN: [RegExp, string][] = [
    [/wikimedia\.org|wikipedia\.org/, 'wikimedia'],
    [/nominatim\.openstreetmap\.org|overpass/, 'openstreetmap'],
    [/api\.frankfurter\.dev/, 'frankfurter'],
    [/places\.googleapis\.com/, 'google places'],
    // Links that open in the user's own maps app or browser, covered by "Links you open".
    [/www\.google\.com|maps\.app\.goo\.gl/, 'links you open'],
    [/example\.com|offto\.example/, ''],
  ];
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' || e.name === 'data' ? [] : walk(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
  const hosts = new Set<string>();
  for (const f of walk(path.resolve(__dirname, '..'))) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) hosts.add(m[1].toLowerCase());
  }
  const policy = text(privacyRaw as LegalDoc);

  it('knows every host in the source', () => {
    const unknown = [...hosts].filter((h) => !KNOWN.some(([re]) => re.test(h)));
    expect(unknown).toEqual([]);
  });
  it('mentions each known service by name', () => {
    for (const h of hosts) {
      const hit = KNOWN.find(([re]) => re.test(h));
      if (hit && hit[1]) expect(policy).toContain(hit[1]);
    }
  });
});
