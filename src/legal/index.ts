import privacyRaw from './privacy.json';
import termsRaw from './terms.json';
import { LEGAL } from '@/config/legal';
import { compose, type LegalDoc } from './compose';

export type LegalKind = 'privacy' | 'terms';
export const isLegalKind = (v: unknown): v is LegalKind => v === 'privacy' || v === 'terms';

export const legalDoc = (kind: LegalKind) => compose(kind, (kind === 'privacy' ? privacyRaw : termsRaw) as LegalDoc, LEGAL);
export { runs } from './compose';
