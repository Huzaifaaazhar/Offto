/**
 * Turns the two legal documents (src/legal/*.json) and the publisher details (src/config/legal.json) into what is shown.
 * No imports on purpose: the app screen and scripts/build-legal.mjs (which writes the hosted pages) both run this file,
 * so the app and the web pages can never differ.
 */
export interface Section { heading: string; body?: string[]; bullets?: string[] }
export interface LegalDoc { title: string; summary: string; sections: Section[] }
export interface LegalSettings { version: string; updated: string; publisherName: string; contactEmail: string; governingLaw: string }
export interface Composed { title: string; summary: string; meta: string[]; sections: Section[] }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 2026-12-17 -> "17 December 2026". Anything else is returned as it is. */
export function longDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m && MONTHS[Number(m[2]) - 1] ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : iso;
}

/** Empty details are left out, never shown as blanks. */
export function compose(kind: 'privacy' | 'terms', doc: LegalDoc, s: LegalSettings): Composed {
  const sections = [...doc.sections];
  if (kind === 'terms' && s.governingLaw.trim()) {
    sections.push({ heading: 'Governing law', body: [`These terms are governed by ${s.governingLaw.trim()}.`] });
  }
  const who = [s.publisherName.trim(), s.contactEmail.trim()].filter(Boolean).join(' · ');
  if (who) sections.push({ heading: 'Contact', body: [`Questions about ${kind === 'privacy' ? 'this policy' : 'these terms'}: ${who}.`] });
  const meta = [`Version ${s.version} · Updated ${longDate(s.updated)}`];
  if (s.publisherName.trim()) meta.push(`Published by ${s.publisherName.trim()}`);
  return { title: doc.title, summary: doc.summary, meta, sections };
}

/** Splits "a **b** c" into plain and bold runs. */
export function runs(text: string): { t: string; b: boolean }[] {
  return text.split('**').map((t, i) => ({ t, b: i % 2 === 1 })).filter((r) => r.t.length > 0);
}
