/** The menus, plates and pages, checked and in order. */
import { type CollectionEntry, getCollection } from 'astro:content';
import { site } from './settings.ts';
import { parseHours } from './hours.ts';
import { DAYS, type Plate, plateFor, type Plates } from './plates.ts';
import { dayName, longDate, weekdays } from './text.ts';

export type Menu = CollectionEntry<'menus'>;
export type Dish = Menu['data']['sections'][number]['items'][number];

/** Seven days of openings, Monday first. */
export const week = parseHours(site.hours);

/** All menus in order, without sections that have no dishes. The first one is on the home page. */
export async function getMenus(): Promise<Menu[]> {
	const menus = await getCollection('menus');
	// The page's <main> has this id already.
	if (menus.some(({ id }) => id === 'main')) throw new Error("src/content/menus/main: this name can't be used for a menu. Call the file something else, such as main-menu.yaml.");
	return menus
		.map((menu) => ({ ...menu, data: { ...menu.data, sections: menu.data.sections.filter((section) => section.items.length) } }))
		.filter((menu) => menu.data.sections.length)
		.sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name));
}

/** The marks used in these menus, in the order of the settings. */
export const marksIn = (menus: Menu[]) => site.marks.filter(({ code }) => menus.some((menu) => menu.data.sections.some((section) => section.items.some((dish) => dish.marks.includes(code)))));

export interface Meal {
	plate: Plate;
	/** The day's name: "Monday". */
	name: string;
	/** For a weekday's plate, 0 to 6 from Monday. */
	day?: number;
	/** For a dated plate: the date, and how it's printed. */
	date?: string;
	shown?: string;
}

/** Every plate: the weekdays', then the dated ones. The script picks from these. */
export async function getMeals(): Promise<{ week: Meal[]; dates: Meal[] }> {
	const [entry] = await getCollection('plates');
	const plates: Plates<Plate> = entry?.data ?? { week: {} };
	const weekly = DAYS.map((_, day) => ({ day, name: weekdays[day]!, plate: plateFor('', day, plates) })).filter((meal): meal is typeof meal & { plate: Plate } => meal.plate !== null);
	const dated = Object.entries(plates.dates ?? {})
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([date, plate]) => ({ date, shown: longDate(date, site.locale), name: dayName(date), plate }));
	return { week: weekly, dates: dated };
}

export const getPages = async () => (await getCollection('pages')).sort((a, b) => a.data.title.localeCompare(b.data.title));
