/**
 * The daily plate. The page and the script both use these, so a plate is
 * picked by the same rules in both. Days count from Monday, which is 0.
 */

export interface Plate {
	main: string;
	sides: [string, string];
	price: number;
	/** What comes with it, printed as "with coffee". */
	with?: string;
}

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

/** `T` is a Plate on the page, and the element that shows it in the script. */
export interface Plates<T> {
	week: Partial<Record<(typeof DAYS)[number], T>>;
	/** Plates for one date, written YYYY-MM-DD. */
	dates?: Record<string, T>;
}

export interface Day {
	day: number;
	/** YYYY-MM-DD */
	date: string;
}

export const addDays = ({ day, date }: Day, count: number): Day => ({
	day: (((day + count) % 7) + 7) % 7,
	date: new Date(Date.parse(date) + count * 864e5).toISOString().slice(0, 10),
});

/** The plate for a day: the one with that date, else the weekday's, else none. */
export const plateFor = <T>(date: string, day: number, plates: Plates<T>): T | null => plates.dates?.[date] ?? plates.week[DAYS[day]!] ?? null;

/** The first plate from a day onwards, up to a year ahead. `only` passes over days that return false. */
export function nextPlate<T>(from: Day, plates: Plates<T>, only: (date: string, day: number) => boolean = () => true): { plate: T; day: number; days: number } | null {
	for (let days = 0; days <= 366; days++) {
		const { date, day } = addDays(from, days);
		const plate = only(date, day) ? plateFor(date, day, plates) : null;
		if (plate) return { plate, day, days };
	}
	return null;
}

/** What each day button shows, Monday first: that day's plate in the seven days from `from`, or null if it has none. */
export const comingWeek = <T>(from: Day, plates: Plates<T>, only: (date: string, day: number) => boolean = () => true) =>
	DAYS.map((_, day) => {
		const days = (day - from.day + 7) % 7;
		const { date } = addDays(from, days);
		const plate = only(date, day) ? plateFor(date, day, plates) : null;
		return plate && { plate, day, days };
	});

// A soft hyphen only shows when a word breaks at it.
const letters = (text: string) => [...text.replaceAll('\u00AD', '')].length;

/** Past these lengths a name takes three lines or more, and the words on the cup take two. */
const LONG = { main: 22, side: 18, with: 6 };
export const isLong = (text: string, part: keyof typeof LONG): boolean => letters(text) > LONG[part];

/** Keeps words such as "Hand-cut" on one line, with a word joiner after the hyphen. */
export const unbroken = (text: string): string => text.replaceAll('-', '-\u2060');

/**
 * What fits in each part of the plate, measured in Chrome with Besley. Type
 * sizes are in hundredths of the plate's width. `size` is the biggest, `word`
 * is size times the letters of the longest word, and `room` is size squared
 * times all the letters.
 */
const PARTS: Record<string, { size: number; word: number; room?: number }> = {
	main: { size: 8.4, word: 97 },
	mainLong: { size: 8.4, word: 82, room: 1485 },
	left: { size: 5, word: 45 },
	leftLong: { size: 5, word: 45, room: 675 },
	right: { size: 5, word: 38 },
	rightLong: { size: 5, word: 38, room: 450 },
	price: { size: 5.6, word: 33.6 },
	priceLong: { size: 4.9, word: 28.2 },
};

/** The type size that fits a name or a price in its part. `long` is from isLong(): for a price, whether the words under it are. */
export function fit(text: string, part: 'main' | 'left' | 'right' | 'price', long: boolean): number {
	const { size, word, room } = PARTS[long ? `${part}Long` : part]!;
	const longest = Math.max(...text.split(/[\s\u00AD]+/).map(letters));
	const sizes = [size, word / longest, room ? Math.sqrt(room / letters(text)) : size];
	// Down to a tenth, so every generator prints the same number.
	return Math.floor(Math.min(...sizes) * 10) / 10;
}
