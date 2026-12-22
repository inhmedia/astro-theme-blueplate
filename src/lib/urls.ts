/**
 * Every link inside the site goes through `href()`, so the theme also works
 * in a subfolder (set `base` in astro.config.mjs).
 */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Adds the base to a path from the site's root. Full addresses and `#anchors` pass through. */
export function href(path: string): string {
	if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(path)) return path;
	return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

/** A whole address, for canonical links and structured data. */
export const absolute = (path: string, origin: URL | string): string => new URL(href(path), origin).toString();
