/**
 * Which copy of a photo to read colours from. Colours need only a few thousand pixels, so a Wikimedia photo is
 * fetched as a 250 px thumbnail instead of the 960 px or full-size file. Anything else is read as it is.
 */
const STEP = /\/(\d+)px-/;

export function paletteUri(uri: string): string {
  if (!/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(uri)) return uri;
  if (uri.includes('/thumb/')) return uri.replace(STEP, '/250px-');
  // A full-size original (…/commons/a/ab/File.jpg) has a thumbnail at …/commons/thumb/a/ab/File.jpg/250px-File.jpg.
  const m = uri.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[a-z]+)\/([0-9a-f]\/[0-9a-f]{2})\/([^/?#]+)(\?.*)?$/i);
  if (m && /\.(jpe?g|png|webp)$/i.test(m[3])) return `${m[1]}/thumb/${m[2]}/${m[3]}/250px-${m[3]}${m[4] ?? ''}`;
  return uri;
}
