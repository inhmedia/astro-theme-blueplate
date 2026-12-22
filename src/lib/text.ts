/** Words made from the settings and the content. */
import { type Closure, type Range, time, type Week } from './hours.ts';

const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** "a", "a and b", "a, b and c" */
export const list = (words: string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** A phone link. An extension at the end ("ext. 12") is kept as one. */
export function tel(number: string): string {
	const [, main = '', extension] = number.match(/^(.*?)(?:\s*(?:ext\.?|x)\s*(\d+))?$/i) ?? [];
	// The (0) in "+44 (0)20" is only for calls inside the country.
	const digits = (main.startsWith('+') ? main.replace('(0)', '') : main).replace(/\D/g, '');
	return `tel:${main.startsWith('+') ? '+' : ''}${digits}${extension ? `;ext=${extension}` : ''}`;
}

/** One day's openings, a line for each: "6:30 am to 3 pm". */
export function hoursText(ranges: Range[], clock: 12 | 24): string[] {
	if (!ranges.length) return ['Closed'];
	return ranges.map(({ open, close }) => (close - open === 1440 && open === 0 ? 'All day' : `${time(open, clock)} to ${time(close, clock)}`));
}

/** The days with openings, for the line that shows before the script has run. True on any day. */
export function summary(week: Week): string {
	const open = NAMES.map((_, day) => day).filter((day) => week[day]!.length);
	if (!open.length) return 'Closed';
	if (open.length === 7) return 'Open every day';
	// Days in a row are a span, even over the weekend: Friday to Monday.
	const starts = open.filter((day) => !week[(day + 6) % 7]!.length);
	if (starts.length === 1 && open.length > 2) return `Open ${NAMES[starts[0]!]} to ${NAMES[(starts[0]! + open.length - 1) % 7]}`;
	return `Open ${list(open.map((day) => NAMES[day]!))}`;
}

/** A date such as "2026-12-24" in full. */
export const longDate = (date: string, locale: string): string => new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));

/** The day of the week a date falls on. */
export const dayName = (date: string): string => NAMES[(new Date(date).getUTCDay() + 6) % 7]!;
export const weekdays: readonly string[] = NAMES;

/** "Closed December 25 to December 26, 2026. Christmas holiday." Dates in the same year print it once. */
export function closureText({ from, to = from, note }: Closure, locale: string): string {
	const last = longDate(to, locale);
	const first = longDate(from, locale);
	const dates = from === to ? last : `${from.slice(0, 4) === to.slice(0, 4) ? first.replace(/(,| de)? \d{4}$/, '') : first} to ${last}`;
	return `Closed ${dates}.${note ? ` ${note}${/[.!?]$/.test(note) ? '' : '.'}` : ''}`;
}

/** YYYY-MM-DD, and a day that exists. */
export const isDate = (text: string): boolean => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);

/** Markdown as plain paragraphs. */
function paragraphs(body: string): string[] {
	return body
		.replace(/^(```|~~~)[\s\S]*?^\1[^\n]*$/gm, '')
		.split(/\n\s*\n/)
		.map((block) => block.trim())
		.filter((block) => block && !/^(import|export)\s/.test(block) && !/^[<#>|-]|^\*\s|^\d+\.\s|^!\[|^\[[^\]]+\]:/.test(block))
		.map((block) =>
			block
				.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
				.replace(/\[([^\]]+)\](?:\([^)]*\)|\[[^\]]*\])/g, '$1')
				.replace(/[*_`]|<[^>]+>/g, '')
				.replace(/\s+/g, ' ')
				.trim(),
		)
		.filter(Boolean);
}

/** The first paragraph, cut between words at about `max` characters. */
export function excerpt(body: string | undefined, max = 155): string | undefined {
	const first = body && paragraphs(body)[0];
	if (!first) return undefined;
	if (first.length <= max) return first;
	const cut = first.slice(0, max - 1);
	return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '')}…`;
}
