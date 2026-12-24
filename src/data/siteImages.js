// Every picture on the site that can be replaced from /admin → "Site Images".
// The list of image spots (with their original files) lives in siteImages.json.
import slots from './siteImages.json';
import { getImageOverrides } from './store';

const defaults = Object.fromEntries(slots.map((s) => [s.key, s.default]));

// Returns a URL-safe image path for an image spot (admin replacement first, then the original).
export function siteImage(key) {
  const src = getImageOverrides()[key] || defaults[key] || '';
  if (!src) return '';
  try {
    return encodeURI(decodeURI(src));
  } catch {
    return src;
  }
}

// Same picture as an inline background style, for elements that use a background photo.
export const siteImageBg = (key) => ({ backgroundImage: `url("${siteImage(key)}")` });
