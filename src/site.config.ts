/**
 * Blueplate: site settings.
 *
 * Everything a restaurant changes lives here: name, address, phone, hours,
 * days closed, and the links in the header and footer. Menus are in
 * `src/content/menus/`, the daily plates in `src/data/plates.yaml`.
 */
import type { Closure } from './lib/hours.ts';
import type { Plate } from './lib/plates.ts';

export interface NavLink {
	label: string;
	href: string;
}

export interface Mark {
	/** What's printed beside a dish, and what dishes use in their `marks` list. */
	code: string;
	/** What it means, printed at the top of the menu. */
	label: string;
	/** A schema.org diet, such as "VeganDiet", for search engines. Full list: https://schema.org/RestrictedDiet */
	diet?: string;
}

export interface SiteConfig {
	/** The restaurant's name. */
	title: string;
	/** A few words after the name in the home page's title tag. Not shown on the page. */
	tagline?: string;
	/** Meta description of the home page, and of pages that have none. */
	description: string;
	/** The site's address, without a slash at the end. */
	url: string;
	/** Language and date order, such as "en-US" or "en-GB". */
	locale: string;
	/** The author in the page heads. The restaurant, if left out. */
	author?: { name: string };

	/** The line at the top of every page. "Street, town" if left out. */
	place?: string;
	/** A line or two under the opening hours at the top of the home page. */
	intro?: string;
	address: { street: string; locality: string; region?: string; postalCode?: string; country: string };
	/** The address as you'd say it, in "Find us". "Street, town" if left out. */
	addressLine?: string;
	/** Parking, buses and what to look for, in "Find us". */
	directions?: string;
	/** A link to the place in a map app. */
	mapUrl?: string;
	/** The whole number, with country code. Every phone link is made from it. Without it, there are none. */
	phone?: string;
	/** The number the way you'd print it. The whole number, if left out. */
	phoneShown?: string;

	/** The restaurant's time zone, such as "America/New_York". The visitor's own is never used. */
	timeZone: string;
	/** The week on one line, in 24-hour time. A day left out is closed. The README has the format. */
	hours: string;
	/** Shown under the name until the script has worked out if you're open, so it has to be true on any day. Made from the hours, if left out. */
	hoursSummary?: string;
	/** How times are printed: 12 for "3 pm", 24 for "15:00". */
	clock: 12 | 24;
	/** Days you're closed that the weekly hours don't cover. `to` is the last closed day. The home page stops listing a closure when it's over. The other pages list it until you delete it. */
	closures?: Closure[];

	/** `code` is the three-letter code for search engines, `symbol` is printed on the plate. `decimals` is how many digits prices have after the point: 2 if left out, 0 for yen. */
	currency: { code: string; symbol: string; decimals?: number };
	/** Dietary marks, and what they mean. */
	marks?: Mark[];
	/** Printed after the marks at the top of the menu. */
	menuNote?: string;
	/** What you call the daily plates, and the words above the day buttons. */
	specials: { title: string; week: string };
	/** One dish to show on the plate when `src/data/plates.yaml` has none. */
	dish?: Plate;

	/** For search engines. */
	cuisine?: string[];
	/** For search engines: "$" to "$$$$", or a range such as "$5 to $18". */
	priceRange?: string;

	/** Large groups: a heading and a sentence or two. */
	groups?: { title: string; message: string };
	/** Links to order online or book a table. Each adds a button to the home page. */
	order?: string;
	reserve?: string;
	/** Where to buy a gift card. Adds a link to the footer. */
	giftCards?: string;

	/** More links in the header, after Menu, Hours and Find us. On phones they're in the footer. */
	nav?: NavLink[];
	/** Links in the footer. */
	footer?: NavLink[];
	/** Your profiles elsewhere. Listed in the footer and given to search engines. */
	social?: NavLink[];
	/** The first words of the footer. */
	copyright: string;
	/** The picture shown when a page is shared. A photo goes in `src/assets/`, which publishes a copy of it, cropped to 1200 by 630. A picture in `public/` is used as it is. */
	defaultImage: { src: string; alt: string };
	/** The line "Theme: Blueplate by PixelRaider" in the footer. */
	credit?: boolean;
}

export const site: SiteConfig = {
	title: 'Nettie’s Lunchroom',
	tagline: 'breakfast and lunch in Marrow Falls',
	description: 'Diner at 212 Pearl Street in Marrow Falls. Breakfast and lunch Monday to Saturday, supper on Fridays, and a different blue plate each day.',
	url: 'https://netties.example',
	locale: 'en-US',

	place: 'Pearl Street at Fourth, Marrow Falls',
	intro: 'Nine stools and six booths. No reservations for parties under six.',
	address: { street: '212 Pearl Street', locality: 'Marrow Falls', region: 'OH', country: 'US' },
	addressLine: '212 Pearl Street, corner of Fourth',
	directions: 'Look for the blue door. Park behind the hardware store, where the first hour is free. The number 6 bus stops right outside.',
	mapUrl: 'https://www.google.com/maps/dir/?api=1&destination=212+Pearl+Street,+Marrow+Falls',
	phone: '+1 555-555-0142',
	phoneShown: '555-0142',

	timeZone: 'America/New_York',
	hours: 'Mon-Thu 6:30-15:00; Fri 6:30-20:00; Sat 7:00-14:00',
	clock: 12,
	closures: [{ from: '2026-12-25', to: '2026-12-26', note: 'Christmas holiday' }],

	currency: { code: 'USD', symbol: '$' },
	marks: [
		{ code: 'V', label: 'vegetarian', diet: 'VegetarianDiet' },
		{ code: 'GF', label: 'no gluten', diet: 'GlutenFreeDiet' },
	],
	menuNote: 'Tell us about allergies before you order.',
	specials: { title: 'Blue plates', week: 'This week’s blue plates' },

	cuisine: ['American', 'Diner'],
	priceRange: '$',

	groups: { title: 'Big tables', message: 'For six or more, call by ten that morning and we can hold two booths side by side.' },
	giftCards: '/gift-cards/',

	nav: [],
	footer: [
		{ label: 'Work here', href: '/jobs/' },
		{ label: 'Allergen list', href: '/allergens/' },
		{ label: 'About', href: '/about/' },
	],
	social: [
		// { label: 'Instagram', href: 'https://www.instagram.com/yourname/' },
	],
	copyright: '© 2026 Nettie’s Lunchroom',
	defaultImage: { src: '/og-default.png', alt: 'A blue divided plate and a cup of coffee over a red lunch counter' },
	credit: true,
};
