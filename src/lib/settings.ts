/** The settings, checked. Everything reads them from here, where a list that was left out is an empty one. */
import { site as given, type SiteConfig } from '../site.config.ts';
import { localNow, parseHours } from './hours.ts';
import { tooFine } from './prices.ts';
import { isDate } from './text.ts';

/** What the site can't do without, and what to write there. */
const NEEDED = {
	title: 'Give the restaurant’s name.',
	description: 'Give a sentence or two for search engines.',
	url: 'Give the site’s address, such as https://example.com.',
	locale: 'Give the language, such as "en-US".',
	'address.street': 'Give the street and number.',
	'address.locality': 'Give the town.',
	'address.country': 'Give the country’s code, such as "US".',
	timeZone: 'Give a name such as "America/New_York".',
	hours: 'Give the week on one line, such as "Mon-Fri 9:00-17:00".',
	'currency.code': 'Give the three-letter code, such as "USD".',
	'currency.symbol': 'Give the symbol to print, such as "$".',
	'specials.title': 'Give the name of your daily specials.',
	'specials.week': 'Give the words above the day buttons.',
	copyright: 'Give the first words of the footer.',
	'defaultImage.src': 'Give the picture’s address, such as "/og-default.png".',
	'defaultImage.alt': 'Describe the picture.',
};
/** These may be empty: closed every day, and no symbol. */
const MAY_BE_EMPTY = ['hours', 'currency.symbol'];

/** Settings that can be left out, and what each one needs when it's there. */
const PARTS = { author: ['name'], groups: ['title', 'message'], closures: ['from'], marks: ['code', 'label'], nav: ['label', 'href'], footer: ['label', 'href'], social: ['label', 'href'] } as const;

const none = (value: unknown): boolean => value === undefined || value === null || value === '';

/** Stops the build when a setting is missing or can't be read, and says which. */
export function checkSettings(site: SiteConfig): void {
	const stop = (setting: string, problem: string): never => {
		throw new Error(`In src/site.config.ts, ${setting}: ${problem}`);
	};

	for (const [setting, help] of Object.entries(NEEDED)) {
		const value = setting.split('.').reduce<unknown>((part, name) => (part as Record<string, unknown> | undefined)?.[name], site);
		if (none(value) && !(value === '' && MAY_BE_EMPTY.includes(setting))) stop(setting, `this setting is missing. ${help}`);
	}
	for (const [setting, names] of Object.entries(PARTS)) {
		const value = site[setting as keyof typeof PARTS];
		for (const [i, part] of [value ?? []].flat().entries()) {
			const missing = names.find((name) => none((part as Record<string, unknown>)[name]));
			if (missing) stop(setting, `"${missing}" is missing${Array.isArray(value) ? ` from number ${i + 1}` : ''}.`);
		}
	}

	const { clock, currency, closures, dish, hours, marks, phone, timeZone } = site;
	try {
		parseHours(hours);
	} catch (error) {
		stop('hours', (error as Error).message);
	}
	try {
		localNow(timeZone);
	} catch {
		stop('timeZone', `"${timeZone}" isn't a time zone. Use a name such as America/New_York or Europe/London.`);
	}
	if (clock !== 12 && clock !== 24) stop('clock', 'use 12 for "3 pm" or 24 for "15:00".');
	if (phone && !/\d/.test(phone)) stop('phone', `"${phone}" has no number in it. Leave the setting out if there's no phone.`);
	const { decimals = 2 } = currency;
	if (!Number.isInteger(decimals) || decimals < 0 || decimals > 4) stop('currency.decimals', 'use a whole number, such as 2 for dollars or 0 for yen.');
	for (const { from, to = from } of closures ?? []) {
		for (const date of [from, to]) if (!isDate(date)) stop('closures', `"${date}" isn't a date. Write it as 2026-12-24.`);
		if (to < from) stop('closures', `"to" (${to}) comes before "from" (${from}).`);
	}
	for (const [i, { code }] of (marks ?? []).entries()) if (marks!.findIndex((mark) => mark.code === code) !== i) stop('marks', `"${code}" is listed twice.`);
	if (dish) {
		if (none(dish.main) || dish.sides?.length !== 2 || dish.sides.some(none) || typeof dish.price !== 'number') stop('dish', 'it needs a "main", two sides and a price, as a number.');
		if (tooFine(dish.price, currency) !== undefined) stop('dish', `"${dish.main}" costs ${dish.price}, but ${currency.decimals === undefined ? 'prices have 2 decimals. Change the price.' : `currency.decimals is ${decimals}. Change one of them.`}`);
		if (dish.with && dish.with.length > 16) stop('dish', `"${dish.with}" is too long for the cup. Use 16 characters or fewer.`);
	}
}

checkSettings(given);

const { closures = [], cuisine = [], footer = [], marks = [], nav = [], social = [] } = given;
export const site = { ...given, closures, cuisine, footer, marks, nav, social };
