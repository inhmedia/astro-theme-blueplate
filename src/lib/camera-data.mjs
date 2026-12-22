// Everything in public/ is published as it is. A phone or camera writes its make,
// model and serial number into a photo, and often where it was taken, so the build
// stops for a picture there with any of that in it, or with metadata packed or
// compressed in a way this can't read. A copyright, the creator's or the camera
// owner's name, or the software may stay. A drawing (SVG) is published as it is from
// src/ too, so one with that data, or with a picture inside it that has it, stops the
// build there as well. The Hugo version has the same rules.
import { closeSync, openSync, readdirSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PICTURE = /\.(jpe?g|jpe|jif|jfif|png|apng|webp|gif|bmp|ico|tiff?|heic|heif|avif|jxl)$/i;
/** A camera's raw files always say which camera took them. */
const RAW = /\.(3fr|ari|arw|bay|cr2|cr3|crw|dcr|dng|erf|fff|gpr|hif|iiq|k25|kdc|mef|mos|mrw|nef|nrw|orf|pef|ptx|raf|raw|rw2|rwl|sr2|srf|srw|x3f)$/i;
/** Endings that can't be a picture's, so large documents, sound and video aren't read. */
const NOT = /\.(md|mdown|markdown|html?|adoc|asciidoc|ad|org|pandoc|pdc|rst|pdf|docx?|odt|rtf|xlsx?|ods|csv|pptx?|odp|txt|epub|ics|vcf|json|xml|mp3|m4a|aac|og[ag]|opus|wav|flac|mp4|m4v|mov|webm|ogv|vtt|srt|css|s[ac]ss|[cm]?js|ts|map|woff2?|ttf|otf|eot|wasm|webmanifest|ya?ml|toml|zip|gz|tgz|tar|7z|rar|xz|bz2|zst|br|dmg|iso|avi|mkv|wmv|3gp|mpe?g|m2ts|mts|aiff?|wma|midi?)$/i;
/** A sidecar, where photo programs keep a photo's data as XMP. */
const SIDECAR = /\.xmp$/i;
/** A drawing, and one compressed with gzip. */
const DRAWING = /\.svgz?$/i;
const XMP = /(exif:GPS(Latitude|Longitude)|tiff:(Make|Model)|(aux|exifEX):(SerialNumber|BodySerialNumber|LensSerialNumber)|photoshop:(City|State|Country)|Iptc4xmpCore:(Location|CountryCode)|Iptc4xmpExt:Location(Created|Shown))/i;
/** How EXIF fields start, with their number and kind, in either byte order. */
const FIELDS = [
	// Make, Model, BodySerialNumber and LensSerialNumber, as text.
	...[0x010f, 0x0110, 0xa431, 0xa435].flatMap((tag) => [[tag & 0xff, tag >> 8, 2, 0], [tag >> 8, tag & 0xff, 0, 2]]),
	// Where the GPS part is.
	...[4, 13].flatMap((kind) => [[0x25, 0x88, kind, 0, 1, 0, 0, 0], [0x88, 0x25, 0, kind, 0, 0, 0, 1]]),
].map((bytes) => Buffer.from(bytes));
/** Make, Model, GPS, and the serial numbers in the EXIF list. */
const TAGS = [271, 272, 34853, 42033, 42037];

/** Where each of the first `most` places `mark` is in `bytes` ends. */
function after(bytes, mark, most = 4) {
	const ends = [];
	const at = Buffer.from(mark, 'latin1');
	for (let i = bytes.indexOf(at); i !== -1 && ends.length < most; i = bytes.indexOf(at, i + at.length)) ends.push(i + at.length);
	return ends;
}

/** Where the picture itself starts in the JPEG that starts at `start`: at its first FF DA. -1 if it's not found. */
function jpegScan(bytes, start) {
	for (let at = start + 2, steps = 0; at + 4 <= bytes.length && bytes[at] === 0xff && steps < 2000; steps++) {
		const kind = bytes[at + 1];
		if (kind === 0xda) return at;
		if (kind === 0xff) at += 1;
		else if ((kind >= 0xd0 && kind <= 0xd8) || kind === 1) at += 2;
		else at += 2 + bytes.readUInt16BE(at + 2);
	}
	return -1;
}

/**
 * The parts of a picture's file that can hold its metadata, so that a large photo isn't read through: in a JPEG,
 * what comes before the picture itself, which starts at the first FF DA, for every JPEG in the file, since a phone
 * can keep a second picture after the first (each starts FF D8 FF, which can't be in a JPEG's picture data); in a
 * PNG, the parts before the picture data (IDAT), or the whole file when text or EXIF comes after the picture data or
 * its parts don't lead to its end (IEND). Other files are read whole.
 */
function metadataPart(bytes) {
	if (bytes[0] === 0xff && bytes[1] === 0xd8) {
		const parts = [];
		const mark = Buffer.from([0xff, 0xd8, 0xff]);
		for (let at = bytes.indexOf(mark); at !== -1 && parts.length < 20; at = bytes.indexOf(mark, at + 3)) {
			const end = jpegScan(bytes, at);
			// Without its FF DA, the first JPEG is read whole, and a later one 64 KB on.
			if (end < 0 && !parts.length) return bytes;
			parts.push(bytes.subarray(at, end < 0 ? at + 65536 : end));
		}
		if (parts.length) return Buffer.concat(parts);
	} else if (bytes.subarray(0, 8).equals(Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'))) {
		let first = -1;
		for (let at = 8; at + 12 <= bytes.length; at += 12 + bytes.readUInt32BE(at)) {
			const kind = bytes.toString('latin1', at + 4, at + 8);
			if (kind === 'IEND') return first >= 0 ? bytes.subarray(0, first) : bytes;
			if (kind === 'IDAT' && first < 0) first = at;
			if (first >= 0 && ['tEXt', 'zTXt', 'iTXt', 'eXIf', 'zxIf', 'caBX'].includes(kind)) return bytes;
		}
	}
	return bytes;
}

/**
 * Whether the EXIF that starts at `start` has the camera's make, model or serial number, or a GPS part, read at the
 * places it gives: Make, Model and GPS in its first list, the serial numbers in the list that EXIF (34665) points
 * to, and IPTC (33723) where it says.
 */
function tiffFields(bytes, start) {
	const little = bytes[start] === 0x49;
	const number = (at, size) => {
		if (at < 0 || at + size > bytes.length) return -1;
		if (size === 2) return little ? bytes.readUInt16LE(at) : bytes.readUInt16BE(at);
		return little ? bytes.readUInt32LE(at) : bytes.readUInt32BE(at);
	};
	let list = number(start + 4, 4);
	for (let round = 0; round < 2 && list >= 8; round++) {
		const count = Math.min(number(start + list, 2), 500);
		let next = -1;
		for (let i = 0; i < count; i++) {
			const entry = start + list + 2 + 12 * i;
			const tag = number(entry, 2);
			if (tag < 0) break;
			if (TAGS.includes(tag)) return true;
			const value = number(entry + 8, 4);
			if (tag === 34665) next = value;
			if (tag === 33723) {
				const length = number(entry + 4, 4) * (number(entry + 2, 2) === 4 ? 4 : 1);
				const from = length <= 4 ? entry + 8 : start + value;
				if (iptcPlace(bytes, from, Math.min(bytes.length, from + length))) return true;
			}
		}
		list = next;
	}
	return false;
}

/**
 * Whether IPTC fields from `at` to `end` say where a photo was taken. Each field is 0x1C, its record, its number and
 * its length in 2 bytes: city (90), sublocation (92), state (95) and country (100, 101) of record 2.
 */
function iptcPlace(bytes, at, end) {
	for (let steps = 0; at >= 0 && at + 5 <= end && bytes[at] === 0x1c && steps < 1000; steps++, at += 5 + bytes.readUInt16BE(at + 3)) {
		if (bytes[at + 1] === 2 && [90, 92, 95, 100, 101].includes(bytes[at + 2])) return true;
	}
	return false;
}

/**
 * Whether a PNG has text that's compressed, or holds a "raw profile": EXIF, XMP or IPTC written out as hex, as
 * ImageMagick, exiv2 and GIMP save them. In iTXt the byte after the name says whether it's compressed.
 */
function pngPacked(bytes) {
	if (!bytes.subarray(0, 8).equals(Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'))) return false;
	for (let at = 8; at + 12 <= bytes.length; at += 12 + bytes.readUInt32BE(at)) {
		const kind = bytes.toString('latin1', at + 4, at + 8);
		if (kind === 'IEND') break;
		if (kind === 'zTXt') return true;
		if (kind === 'tEXt' || kind === 'iTXt') {
			const data = bytes.subarray(at + 8, Math.min(bytes.length, at + 8 + bytes.readUInt32BE(at)));
			const name = data.indexOf(0);
			const keyword = data.toString('latin1', 0, name < 0 ? Math.min(79, data.length) : name);
			if (keyword.startsWith('Raw profile type') || (kind === 'iTXt' && name >= 0 && data[name + 1] === 1)) return true;
		}
	}
	return false;
}

/**
 * What a picture's file says about where it was taken and with what: "camera" for the camera's make, model or serial
 * number, or the place, "packed" for metadata packed or compressed in a way this can't read, and "" for neither.
 */
export function cameraData(whole) {
	const bytes = metadataPart(whole);
	// EXIF is a small TIFF: II or MM for the byte order, and where its first list of fields is. It comes after
	// "Exif\0\0" in a JPEG, HEIC or AVIF, in the eXIf part of a PNG and the EXIF part of a WebP, and is the whole of a
	// TIFF. The fields are looked for in the first 64 KB after each EXIF mark, and read where each TIFF start says.
	const windows = ['Exif\0\0', 'eXIf', 'EXIF'].flatMap((mark) => after(bytes, mark).map((at) => bytes.subarray(at, at + 65536)));
	if (windows.some((part) => FIELDS.some((one) => part.includes(one)))) return 'camera';
	for (const mark of ['II*\0', 'MM\0*']) if (after(bytes, mark, 8).some((at) => tiffFields(bytes, at - 4))) return 'camera';
	// XMP is text. Place names in any other text say the same.
	for (const at of after(bytes, '<x:xmpmeta')) {
		const end = bytes.indexOf('</x:xmpmeta>', at);
		if (XMP.test(bytes.toString('latin1', at, end < 0 ? bytes.length : end))) return 'camera';
	}
	if (bytes.includes('GPSLatitude') || bytes.includes('GPSLongitude')) return 'camera';
	// IPTC is in the part of a JPEG that Photoshop names 8BIM 0404: a name, its length in 4 bytes, then the fields.
	for (let at of after(bytes, '8BIM\x04\x04')) {
		at += bytes[at] + 1;
		if (at % 2) at += 1;
		if (at + 4 < bytes.length && iptcPlace(bytes, at + 4, Math.min(bytes.length, at + 4 + bytes.readUInt32BE(at)))) return 'camera';
	}
	// Packed or compressed: PNG text, and JPEG XL's compressed parts.
	if (pngPacked(whole) || bytes.includes('brobExif') || bytes.includes('brobxml ')) return 'packed';
	return '';
}

/** Characters written as %XX in a data: address that the check needs. */
const ESCAPES = { '3a': ':', '3b': ';', '2c': ',', '2f': '/', 22: '"', 27: "'", '3c': '<', '3e': '>', '3d': '=', 20: ' ', 23: '#', '2b': '+', 25: '%' };

/**
 * What a drawing (SVG) says about where a photo was taken and with what: "camera" for the camera's make, model or
 * serial number, or the place, in its text, such as XMP in its metadata; "inside" for a picture kept inside it,
 * written into the file as a data: address, that has them; "packed" for a picture inside it that this can't read, or
 * a compressed drawing (.svgz); and "" for none of these. A drawing made over a phone photo can keep the whole photo
 * in it. A drawing inside a drawing is read the same way, two deep.
 */
export function drawingData(bytes, depth = 0) {
	if (bytes[0] === 0x1f && bytes[1] === 0x8b) return 'packed';
	const text = bytes.toString('latin1');
	if (XMP.test(text) || text.includes('GPSLatitude') || text.includes('GPSLongitude')) return 'camera';
	for (const { what } of dataPictures(text, depth)) if (what) return what === 'packed' ? 'packed' : 'inside';
	return '';
}

/**
 * The pictures written into `text` as data: addresses, such as data:image/jpeg;base64,… in an href, a src or a
 * style, the first 50, as `bytes` (null when they can't be read) and `what`: what cameraData says of a picture, or
 * drawingData of a drawing, or "packed" for one that can't be read. Its data ends at a quote, a bracket or a tag.
 * Line ends and spaces in base64 don't count.
 */
export function dataPictures(text, depth = 0) {
	const found = [];
	for (const [, type, options, data] of [...text.matchAll(/data:image\/([a-z0-9.+-]+)((?:;[a-z0-9=._+-]*)*),([^"')<>]*)/gi)].slice(0, 50)) {
		const kind = type.toLowerCase();
		let inside = null;
		if (options.toLowerCase().includes(';base64')) {
			const clean = data.replace(/\s|&#x?[0-9a-f]+;|%0[ad]|%20/gi, '');
			const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
			if (/^[A-Za-z0-9+/]*={0,2}$/.test(padded) && padded.length % 4 === 0) inside = Buffer.from(padded, 'base64');
		} else if (kind.startsWith('svg')) {
			inside = Buffer.from(data.replace(/%(3a|3b|2c|2f|22|27|3c|3e|3d|20|23|2b|25)/gi, (_, code) => ESCAPES[code.toLowerCase()]), 'latin1');
		}
		const what = !inside ? 'packed' : kind.startsWith('svg') ? (depth < 2 ? drawingData(inside, depth + 1) : 'packed') : cameraData(inside);
		found.push({ bytes: inside, what });
	}
	return found;
}

/** The first 16 bytes of a file, so that one that isn't a picture isn't read whole. */
function head(file) {
	const bytes = Buffer.alloc(16);
	const fd = openSync(file, 'r');
	try {
		return bytes.subarray(0, readSync(fd, bytes, 0, 16, 0));
	} finally {
		closeSync(fd);
	}
}

/** Whether a file starts the way a picture does: JPEG, PNG, GIF, WebP, TIFF, an icon, JPEG XL, HEIC or AVIF. */
function pictureStart(bytes) {
	const head = bytes.toString('latin1', 0, 16);
	return ['\xff\xd8\xff', '\x89PNG', 'GIF8', 'II*\0', 'MM\0*', '\0\0\x01\0', '\xff\x0a'].some((start) => head.startsWith(start)) || (head.startsWith('RIFF') && head.includes('WEBP')) || head.includes('ftyp') || head.includes('JXL ');
}

/**
 * The pictures in `folder` with camera or location data in them, metadata this can't read, or a camera's raw file,
 * as `name`, a path from the folder with "/", and `what`: "camera", "packed" or "raw". Every file is read except
 * those whose ending says they can't be a picture, and it's a picture when its name ends like one or its first bytes
 * start like one, whatever else its name says: a photo program's copy such as IMG_1.jpg_original, a camera's .THM
 * or .MPO, a name that starts with a dot or has no ending. A sidecar (.xmp) is read as the XMP of a photo, and a
 * drawing (.svg, .svgz) by drawingData, with `what` "camera", "inside" or "packed". Folders, and folders and files
 * linked into it, are walked whatever their names. With `drawings`, only drawings are read.
 */
export function cameraPictures(folder, drawings = false) {
	const found = [];
	const seen = new Set();
	const walk = (dir, at) => {
		let names = [];
		try {
			const real = realpathSync(dir);
			if (seen.has(real)) return;
			seen.add(real);
			names = readdirSync(dir);
		} catch {
			return;
		}
		for (const name of names) {
			const file = join(dir, name);
			const where = at ? `${at}/${name}` : name;
			let stat;
			try {
				stat = statSync(file);
			} catch {
				continue;
			}
			if (stat.isDirectory()) walk(file, where);
			else if (!stat.isFile() || (drawings && !DRAWING.test(name))) continue;
			else if (DRAWING.test(name)) {
				const what = drawingData(readFileSync(file));
				if (what) found.push({ name: where, what });
			} else if (RAW.test(name)) found.push({ name: where, what: 'raw' });
			else if (!NOT.test(name) && (PICTURE.test(name) || SIDECAR.test(name) || pictureStart(head(file)))) {
				const what = cameraData(readFileSync(file));
				if (what) found.push({ name: where, what });
			}
		}
	};
	walk(folder, '');
	return found.sort((a, b) => (a.name < b.name ? -1 : 1));
}

/**
 * The drawings (.svg, .svgz) in `folder`, such as src/, with camera or location data in them or in a picture inside
 * them, a picture inside them this can't read, or compressed, as `name` and `what`: "camera", "inside" or "packed".
 * Astro publishes a drawing beside a page or in src/assets/ as it is.
 */
export function cameraDrawings(folder) {
	return cameraPictures(folder, true);
}
