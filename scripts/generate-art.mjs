/**
 * Draws the picture for shared links and the favicon, in the colors of
 * src/styles/tokens.css. Run it after you change the palette:
 *   npm run art
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = new URL('../', import.meta.url);
const tokens = readFileSync(new URL('src/styles/tokens.css', root), 'utf8');

/** A color from tokens.css as sRGB hex, since sharp can't read oklch(). */
function color(name) {
	const [, L, C, H] = tokens.match(new RegExp(`--color-${name}:\\s*oklch\\(([\\d.]+)%\\s+([\\d.]+)\\s+([\\d.]+)\\)`)) ?? [];
	if (!L) throw new Error(`--color-${name} isn't an oklch() color in src/styles/tokens.css`);
	const a = C * Math.cos((H * Math.PI) / 180);
	const b = C * Math.sin((H * Math.PI) / 180);
	const l = (L / 100 + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L / 100 - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L / 100 - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
	const hex = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * Math.max(v, 0) : 1.055 * Math.min(v, 1) ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0');
	return `#${rgb.map(hex).join('')}`;
}

/** The drawing from a component, with its colors filled in. */
const drawing = (path, n = 0) => {
	const svgs = [...readFileSync(new URL(path, root), 'utf8').matchAll(/<svg[^>]*>([\s\S]*?)<\/svg>/g)];
	return svgs[n][1].replace(/var\(--color-([\w-]+)\)/g, (_, name) => color(name));
};

const plate = drawing('src/components/Plate.astro');
const stool = (x) => `<svg x="${x}" y="505" width="150" height="208">${drawing('src/components/Counter.astro', 2).match(/<pattern[^>]*>([\s\S]*?)<\/pattern>/)[1]}</svg>`;

const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
	<rect width="1200" height="630" fill="${color('sky')}"/>
	<svg x="395" y="22" width="410" height="410" viewBox="0 0 202 202">${plate}</svg>
	<svg x="60" y="330" width="180" height="120" viewBox="0 0 120 80">${drawing('src/components/Counter.astro', 0)}</svg>
	<svg x="930" y="330" width="225" height="120" viewBox="0 0 150 80">${drawing('src/components/Counter.astro', 1)}</svg>
	<rect y="450" width="1200" height="34" fill="${color('red')}"/>
	<rect y="484" width="1200" height="8" fill="${color('chrome')}"/>
	<rect y="492" width="1200" height="138" fill="${color('ink')}"/>
	${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => stool(i * 150)).join('\n\t')}
</svg>`;
await sharp(Buffer.from(card)).png({ palette: true }).toFile(fileURLToPath(new URL('public/og-default.png', root)));

writeFileSync(
	new URL('public/favicon.svg', root),
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="${color('plate')}"/><circle cx="16" cy="16" r="12.7" fill="none" stroke="${color('china')}" stroke-width="1.2"/><path d="M6.5 14.8a9.6 9.6 0 0 1 19 0zM6.5 17.2h8.3v8.3a9.6 9.6 0 0 1-8.3-8.3zM25.5 17.2h-8.3v8.3a9.6 9.6 0 0 0 8.3-8.3z" fill="${color('well')}"/></svg>\n`,
);
