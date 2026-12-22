// @ts-check
import { existsSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import sharp from 'sharp';
import { baseLinks, pathWithoutBase, readBase } from './src/lib/base-links.mjs';
import { cameraDrawings, cameraPictures, dataPictures } from './src/lib/camera-data.mjs';
import { scrollableTables } from './src/lib/scrollable-tables.mjs';
import { site } from './src/site.config.ts';

/**
 * Pages with `noindex: true` stay out of the sitemap. The sitemap integration
 * only sees addresses, so this reads the front matter.
 */
function noindexPaths() {
	const folder = './src/content/pages';
	/** @type {string[]} */
	let files = [];
	try {
		files = readdirSync(folder, { recursive: true }).map(String);
	} catch {
		// No standalone pages.
	}
	return new Set(
		files
			.filter((file) => /\.mdx?$/.test(file) && /^---\r?\n(?:(?!---)[^\n]*\n)*?noindex:\s*true\s*$/m.test(readFileSync(`${folder}/${file}`, 'utf8')))
			.map((file) => `/${file.replace(/\.mdx?$/, '').toLowerCase()}/`),
	);
}

const hidden = noindexPaths();

/**
 * What a stop for a drawing says after its name, and what to do, for what drawingData found.
 * @type {Record<string, [string, string]>}
 */
const drawingSays = {
	camera: ['has camera or location data in it', 'Save it again without that data.'],
	inside: ['has a picture inside it with camera or location data in it', 'Save that picture again without that data, then save the drawing again with the new copy.'],
	packed: ['has a picture inside it that the theme can’t read, or is compressed, so the theme can’t see whether it has camera or location data', 'Save it again as an .svg, with any picture inside it saved again as a JPEG or PNG without that data.'],
};

/**
 * Stops the build for a picture in public/ with camera or location data in it, metadata the theme can't read, or a
 * camera's raw file, and for a drawing in public/ or src/ with that data in it or in a picture inside it. Gives the
 * site's picture for shared links, when it's in public/, its own size. At the end of the build, stops for a photo
 * with that data that a page or component of the site's own put on the site itself: Astro writes a photo's .src, or
 * an import that ends in ?url, to the folder of its own files as it is, or into the page when it's small. A copy in
 * that folder is taken out again.
 * @returns {import('astro').AstroIntegration}
 */
function privatePictures() {
	let folder = './public';
	let source = './src';
	let root = '.';
	let assets = '_astro';
	/** The files Vite read for the build, by their whole path, with the queries they were imported with, such as "url" or "inline". */
	/** @type {Map<string, Set<string>>} */
	const read = new Map();
	return {
		name: 'blueplate-private-pictures',
		hooks: {
			'astro:config:setup': async ({ config, updateConfig }) => {
				/** @type {{ width: number, height: number } | null} */
				let size = null;
				try {
					const { width, height, autoOrient } = await sharp(join(fileURLToPath(config.publicDir), site.defaultImage.src)).metadata();
					size = autoOrient ?? { width, height };
				} catch {
					// Not in public/, or not a picture sharp can read.
				}
				read.clear();
				updateConfig({
					vite: {
						define: { 'import.meta.env.BLUEPLATE_SITE_PICTURE_SIZE': JSON.stringify(size) },
						plugins: [
							{
								// A page can import a photo from anywhere, outside the site's folder too.
								name: 'blueplate:files-read',
								apply: 'build',
								enforce: 'pre',
								load(/** @type {string} */ id) {
									const [path, query = ''] = id.split('?');
									if (isAbsolute(path) && !/[\\/]node_modules[\\/]/.test(path) && !/\.(?:[cm]?[jt]sx?|astro|mdx?|css|json)$/i.test(path)) {
										const queries = read.get(path) ?? new Set();
										for (const key of new URLSearchParams(query).keys()) queries.add(key);
										read.set(path, queries);
									}
									return null;
								},
							},
						],
					},
				});
			},
			'astro:config:done': ({ config }) => {
				folder = fileURLToPath(config.publicDir);
				source = fileURLToPath(config.srcDir);
				root = fileURLToPath(config.root);
				assets = config.build.assets;
			},
			'astro:build:start': () => {
				const found = cameraPictures(folder).map(({ name, what }) => {
					const file = `public/${name}`;
					if (/\.svgz?$/i.test(name)) return `${file} ${drawingSays[what][0]}, and everything in public/ is published as it is. ${drawingSays[what][1]}`;
					if (what === 'raw') return `${file} is a raw file from a camera, which says which camera took it, and everything in public/ is published as it is. Save it as a JPEG without that data, or as a JPEG in src/assets/ and name that in a page’s front matter or text: the theme publishes copies without it.`;
					const why = what === 'packed' ? 'has metadata in it that’s packed or compressed, so the theme can’t see whether it has camera or location data' : 'has camera or location data in it';
					let where = 'Save it again without that data, or save it as a JPEG in src/assets/ and name that in a page’s front matter or text: the theme publishes copies without it.';
					if (/\.(jpe?g|png|webp|avif|gif|tiff?)$/i.test(name)) {
						where =
							`/${name}` === site.defaultImage.src
								? `Save it again without that data, or move it to src/assets/${name}: the theme then publishes a copy for shared links without it.`
								: `Save it again without that data, or move it to src/assets/${name} and name it in a page’s front matter or text: the theme publishes copies without it.`;
					}
					// A sidecar, or a copy that a photo program keeps beside the photo.
					if (/\.xmp$|\.(jpe?g|png|tiff?|webp|heic|heif|avif)[._~-][^/]*$/i.test(name)) where = 'Take it out, or save it again without that data.';
					if (/^(apple-touch-icon|favicon|android-chrome|mstile)[^/]*$/i.test(name)) where = 'Save it again without that data. Browsers ask for it by its name, so it has to stay where it is.';
					return `${file} ${why}, and everything in public/ is published as it is. ${where}`;
				});
				for (const { name, what } of cameraDrawings(source)) found.push(`${relative(root, join(source, name)).split('\\').join('/')} ${drawingSays[what][0]}, and a drawing is published as it is. ${drawingSays[what][1]}`);
				if (found.length) throw new Error(found.join('\n'));
			},
			'astro:build:done': ({ dir }) => {
				const out = fileURLToPath(dir);
				const where = (/** @type {string} */ path) => relative(root, path).split('\\').join('/');
				/** @type {string[] | null} */
				let sources = null;
				/** The files a page can import: those in src/ first, then the rest of the site's folder, but not node_modules/, the build's folder or hidden folders. */
				const walk = (/** @type {string} */ dir, /** @type {string[]} */ found = []) => {
					for (const entry of readdirSync(dir, { withFileTypes: true })) {
						const path = join(dir, entry.name);
						if (entry.isDirectory()) {
							if (!entry.name.startsWith('.') && entry.name !== 'node_modules' && ![resolve(out), resolve(source)].includes(resolve(path))) walk(path, found);
						} else found.push(path);
					}
					return found;
				};
				/** A path by the way the site's folder is written, so a file in it is named from there and one outside by ../. */
				const real = (/** @type {string} */ path) => {
					try {
						return join(root, relative(realpathSync(root), realpathSync(path)));
					} catch {
						return path;
					}
				};
				const files = () =>
					(sources ??= [...readdirSync(source, { recursive: true }).map((path) => join(source, String(path))), ...walk(root), ...[...read.keys()].map(real)]).filter((path) => statSync(path, { throwIfNoEntry: false })?.isFile());
				/** What a file was imported with, such as "inline". */
				const imported = (/** @type {string} */ file) => new Set([...read].filter(([path]) => real(path) === file).flatMap(([, queries]) => [...queries]));
				/** The file of the site's own, or one Vite read from outside it, with these bytes, named like `named` when that's given. */
				const fileOf = (/** @type {Buffer} */ bytes, named = '') => files().find((path) => (!named || basename(path) === named) && readFileSync(path).equals(bytes)) ?? '';
				const from = (/** @type {Buffer} */ bytes, named = '') => {
					const file = fileOf(bytes, named);
					return file ? where(file) : '';
				};
				const isDrawing = (/** @type {Buffer} */ bytes) => /^\s*</.test(bytes.toString('latin1', 0, 64));
				/**
				 * Whether this text holds a picture with these bytes, in a drawing inside it too, two deep.
				 * @param {string} text
				 * @param {Buffer} bytes
				 * @returns {boolean}
				 */
				const holds = (text, bytes, depth = 0) =>
					dataPictures(text, depth).some((/** @type {{ bytes: Buffer | null }} */ inside) => Boolean(inside.bytes && (inside.bytes.equals(bytes) || (depth < 2 && isDrawing(inside.bytes) && holds(inside.bytes.toString('latin1'), bytes, depth + 1)))));
				/** The drawing of the site's own, or one Vite read, that holds a picture with these bytes. */
				const holder = (/** @type {Buffer} */ bytes) => files().find((path) => /\.svg$/i.test(path) && holds(readFileSync(path, 'latin1'), bytes)) ?? '';
				/** @type {Record<string, string>} */
				const why = {
					camera: 'has camera or location data in it',
					packed: 'has metadata in it that’s packed or compressed, so the theme can’t see whether it has camera or location data',
					raw: 'is a raw file from a camera, which says which camera took it',
				};
				const advice = 'Show it with Markdown or a page’s front matter, which publish copies without that data, or save it again without that data.';
				const found = [];
				// public/ was read at the start. Each file is taken out as it's found.
				for (const { name, what } of existsSync(out) ? cameraPictures(out) : []) {
					const file = join(out, name);
					const bytes = readFileSync(file);
					rmSync(file);
					// Astro names a copy of a file in src/ after it, with a hash before the ending.
					const copy = name.startsWith(`${assets}/`);
					const named = copy ? basename(name).replace(/\.[\w-]+(\.\w+)$/, '$1') : basename(name);
					const drawing = /\.svgz?$/i.test(name);
					const said = drawing ? drawingSays[what] : [why[what], advice];
					const how = copy ? ', as Astro does for a file’s .src or an import that ends in ?url' : '';
					found.push(`${from(bytes, named) || from(bytes) || where(file)} ${said[0]}, and a page or component of your own put the ${drawing ? 'drawing' : 'photo'} itself in ${where(file)}${how}. ${said[1]} The build took it out of ${where(out)}/ again. Delete ${where(out)}/ before you build again.`);
				}
				// A small one is written into the page, its script or its styles.
				const texts = readdirSync(out, { recursive: true }).map(String).filter((name) => /\.(html?|[cm]?js|css)$/i.test(name));
				for (const name of texts) {
					const text = readFileSync(join(out, name), 'latin1');
					if (!text.includes('data:image/')) continue;
					/** How the file came to be in the page: ?inline always writes it there, ?url when it's small. */
					const small = (/** @type {string} */ kind, /** @type {string} */ file) =>
						`a page or component of your own put the ${kind} itself in ${where(join(out, name))}, as Astro does for ${file && imported(file).has('inline') ? `a ${kind} imported with ?inline` : `a small ${kind} imported with ?url`}.`;
					for (const { bytes, what } of dataPictures(text)) {
						if (!bytes || !what) continue;
						// A drawing from src/ or public/ stopped the build at its start. One from elsewhere is named by its bytes.
						if (isDrawing(bytes)) {
							const file = fileOf(bytes);
							if (drawingSays[what]) found.push(`${file ? where(file) : 'A drawing'} ${drawingSays[what][0]}, and ${small('drawing', file)} ${drawingSays[what][1]} Then delete ${where(out)}/ before you build again.`);
							continue;
						}
						if (!why[what]) continue;
						// A photo inside a drawing is named by the drawing, when Astro writes the drawing as text and the photo is read on its own.
						const file = fileOf(bytes);
						const held = file ? '' : holder(bytes);
						const says = drawingSays[what === 'packed' ? 'packed' : 'inside'];
						if (held) found.push(`${where(held)} ${says[0]}, and ${small('drawing', held)} ${says[1]} Then delete ${where(out)}/ before you build again.`);
						else found.push(`${file ? where(file) : 'A photo'} ${why[what]}, and ${small('photo', file)} ${advice} Then delete ${where(out)}/ before you build again.`);
					}
				}
				if (found.length) throw new Error([...new Set(found)].join('\n'));
			},
		},
	};
}

// https://astro.build/config
export default defineConfig({
	site: site.url,
	trailingSlash: 'always',
	markdown: {
		processor: satteri({ hastPlugins: [baseLinks, scrollableTables] }),
	},
	vite: {
		build: {
			// Keeps the home page's script in the page, so the plate isn't empty while a file loads.
			assetsInlineLimit: (file, content) => (file.endsWith('.js') && content.length < 5120 ? true : undefined),
		},
	},
	integrations: [readBase, privatePictures(), mdx(), sitemap({ filter: (page) => !hidden.has(pathWithoutBase(page)) })],
	fonts: [
		{
			provider: fontProviders.fontsource(),
			name: 'Besley',
			cssVariable: '--font-besley',
			weights: ['400 900'],
			styles: ['normal'],
			subsets: ['latin', 'latin-ext'],
			fallbacks: ['serif'],
		},
		{
			provider: fontProviders.fontsource(),
			name: 'Libre Franklin',
			cssVariable: '--font-libre-franklin',
			weights: ['100 900'],
			styles: ['normal'],
			subsets: ['latin', 'latin-ext', 'vietnamese'],
			fallbacks: ['sans-serif'],
		},
	],
});
