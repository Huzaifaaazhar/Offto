import Constants from 'expo-constants';
import legal from './legal.json';

/**
 * Who publishes the app and which version of the legal documents is current.
 * Fill in src/config/legal.json, then run `node scripts/build-legal.mjs` to refresh the hosted pages.
 * Anything left empty is simply left out of the documents, so nothing shows as a blank to fill in.
 *   version        bump on any change to src/legal/privacy.json or terms.json
 *   updated        the date of that change (YYYY-MM-DD)
 *   publisherName  your name or company
 *   contactEmail   where people can write to you
 *   governingLaw   for example "the laws of Pakistan"; adds a governing-law clause to the terms
 *   hostedBaseUrl  where the pages in /public are hosted, for example "https://offto.example", used by the stores
 */
export const LEGAL = legal as {
  version: string; updated: string; publisherName: string; contactEmail: string; governingLaw: string; hostedBaseUrl: string;
};

export const APP_VERSION: string = Constants.expoConfig?.version ?? '1.0.0';
