import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { tooFine } from './lib/prices.ts';
import { site } from './lib/settings.ts';
import { isDate } from './lib/text.ts';

const text = z.string().trim().min(1);
const codes = site.marks.map((mark) => mark.code);

/** Stops at a price the currency can't print, rather than rounding it. */
function printable(name: string, price: number | string, ctx: z.RefinementCtx) {
	const amount = tooFine(price, site.currency);
	const { decimals } = site.currency;
	if (amount !== undefined) ctx.addIssue({ code: 'custom', path: ['price'], message: `"${name}" costs ${amount}, but ${decimals === undefined ? 'prices have 2 decimals. Change the price' : `currency.decimals in src/site.config.ts is ${decimals}. Change one of them`}` });
}

const item = z.strictObject({
	name: text,
	/** A number, a word ("Market price"), or labelled prices ("Cup 4.00, Bowl 6.50"). */
	price: z.union([z.number().min(0), text], { error: 'needs a price: a number, "Market price", or "Cup 4.00, Bowl 6.50"' }),
	description: text.optional(),
	/** Codes from `marks` in site.config.ts. */
	marks: z
		.array(text.refine((code) => codes.includes(code), { error: ({ input }) => `"${input}" isn't one of the marks in src/site.config.ts (${codes.join(', ') || 'none are set'})` }))
		.nullish()
		.transform((marks) => marks ?? []),
	/** Strikes the name through and prints "Sold out" for the price. */
	soldOut: z.boolean().default(false),
}).superRefine((dish, ctx) => printable(dish.name, dish.price, ctx));

/** One file per menu: `src/content/menus/<id>.yaml`. */
const menus = defineCollection({
	loader: glob({ base: './src/content/menus', pattern: '**/*.{yaml,yml}' }),
	schema: z.strictObject({
		name: text,
		/** When it's served, or how to order from it. */
		note: text.optional(),
		/** Lowest first. The first menu is the one on the home page. */
		order: z.number().default(100),
		sections: z
			.array(z.strictObject({ name: text, note: text.optional(), items: z.array(item).nullish().transform((items) => items ?? []) }))
			.nullish()
			.transform((sections) => sections ?? []),
	}),
});

const plate = z.strictObject({
	main: text,
	sides: z.tuple([text, text], { error: 'needs two sides: [Buttered greens, Mashed potato]' }),
	price: z.number({ error: 'needs a price, as a number' }).min(0),
	/** What comes with it: `coffee` prints "with coffee". It has to fit on the cup. */
	with: text.max(16, { error: 'is too long for the cup. Use 16 characters or fewer' }).optional(),
}).superRefine((dish, ctx) => printable(dish.main, dish.price, ctx));

/** YAML reads a date without quotes as a moment in time. Turns that back into the date. */
const dateKey = (key: string): string => (isDate(key) || !/^\w{3} \w{3} \d\d \d{4} /.test(key) ? key : new Date(key).toISOString().slice(0, 10));

/** The daily plates: `src/data/plates.yaml`. */
const plates = defineCollection({
	loader: glob({ base: './src/data', pattern: 'plates.yaml' }),
	schema: z.strictObject({
		week: z
			.strictObject({ mon: plate, tue: plate, wed: plate, thu: plate, fri: plate, sat: plate, sun: plate })
			.partial()
			.nullish()
			.transform((week) => week ?? {}),
		dates: z
			.record(z.string(), plate)
			.nullish()
			.transform((dates, ctx) => {
				const found = Object.entries(dates ?? {}).map(([key, value]) => [dateKey(key), value] as const);
				for (const [key] of found) if (!isDate(key)) ctx.addIssue({ code: 'custom', message: `"${key}" isn't a date. Write it as "2026-12-24"` });
				return Object.fromEntries(found);
			}),
	}),
});

/** Standalone pages: `src/content/pages/<id>.md`, served at `/<id>/`. */
const pages = defineCollection({
	loader: glob({ base: './src/content/pages', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			/** The title tag, and the heading unless `heading` is set. */
			title: text,
			heading: text.optional(),
			/** Meta description. The first paragraph, if left out. */
			description: text.optional(),
			/** The picture for shared links, cropped to 1200 by 630. */
			image: image().optional(),
			imageAlt: text.optional(),
			/** Marks the page as an AboutPage for search engines. */
			about: z.boolean().default(false),
			/** Keeps the page out of search engines, the sitemap and llms.txt. */
			noindex: z.boolean().default(false),
		}),
});

export const collections = { menus, plates, pages };
