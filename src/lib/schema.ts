/**
 * Structured data. Every node has an `@id`, so they link up:
 * WebSite → Restaurant → Menu → MenuSection → MenuItem.
 */
import { site } from './settings.ts';
import { type Menu, week } from './content.ts';
import { specification } from './hours.ts';
import { price } from './prices.ts';
import { absolute } from './urls.ts';

type Node = Record<string, unknown>;
export interface Crumb {
	name: string;
	path: string;
}

const id = (path: string, name: string, origin: URL) => `${absolute(path, origin)}#${name}`;
export const menuPath = (menu: Menu) => `/menu/#${menu.id}`;
const menuId = (menu: Menu, origin: URL) => absolute(menuPath(menu), origin);

export const websiteNode = (origin: URL): Node => ({
	'@type': 'WebSite',
	'@id': id('/', 'website', origin),
	url: absolute('/', origin),
	name: site.title,
	description: site.description,
	inLanguage: site.locale,
	publisher: { '@id': id('/', 'restaurant', origin) },
});

/** The restaurant. `full` lists the menus whose dishes are on this page; the others get a name and a link. `image` is the site's picture. */
export function restaurantNode(menus: Menu[], full: Menu[], origin: URL, image: string): Node {
	const { street, locality, region, postalCode, country } = site.address;
	const hours = specification(week);
	const profiles = site.social.map((link) => link.href).filter((href) => /^https?:/i.test(href));
	return {
		'@type': 'Restaurant',
		'@id': id('/', 'restaurant', origin),
		name: site.title,
		url: absolute('/', origin),
		description: site.description,
		image,
		...(site.phone && { telephone: site.phone }),
		address: {
			'@type': 'PostalAddress',
			streetAddress: street,
			addressLocality: locality,
			...(region && { addressRegion: region }),
			...(postalCode && { postalCode }),
			addressCountry: country,
		},
		...(site.mapUrl && { hasMap: site.mapUrl }),
		...(site.cuisine.length && { servesCuisine: site.cuisine }),
		...(site.priceRange && { priceRange: site.priceRange }),
		currenciesAccepted: site.currency.code,
		...(hours.length && { openingHoursSpecification: hours }),
		// Search engines read "00:00 to 00:00" as closed all day.
		...(site.closures.length && {
			specialOpeningHoursSpecification: site.closures.map(({ from, to = from }) => ({ '@type': 'OpeningHoursSpecification', validFrom: from, validThrough: to, opens: '00:00', closes: '00:00' })),
		}),
		...(site.reserve && { acceptsReservations: absolute(site.reserve, origin) }),
		...(menus.length && {
			hasMenu: menus.map((menu) => (full.includes(menu) ? { '@id': menuId(menu, origin) } : { '@type': 'Menu', '@id': menuId(menu, origin), name: menu.data.name, url: menuId(menu, origin) })),
		}),
		...(profiles.length && { sameAs: profiles }),
	};
}

/** A menu with its sections, dishes, prices and diets. */
export const menuNode = (menu: Menu, origin: URL): Node => ({
	'@type': 'Menu',
	'@id': menuId(menu, origin),
	name: menu.data.name,
	url: menuId(menu, origin),
	...(menu.data.note && { description: menu.data.note }),
	inLanguage: site.locale,
	hasMenuSection: menu.data.sections.map((section) => ({
		'@type': 'MenuSection',
		name: section.name,
		...(section.note && { description: section.note }),
		hasMenuItem: section.items.map((dish) => {
			// A price that's a word has no number to give.
			const offers = price(dish.price, site.currency).flatMap(({ label, text, amount }) =>
				amount === undefined ? [] : [{ '@type': 'Offer', ...(label && { name: label }), price: text, priceCurrency: site.currency.code, ...(dish.soldOut && { availability: 'https://schema.org/SoldOut' }) }],
			);
			const diets = site.marks.flatMap(({ code, diet }) => (diet && dish.marks.includes(code) ? [`https://schema.org/${diet}`] : []));
			return {
				'@type': 'MenuItem',
				name: dish.name,
				...(dish.description && { description: dish.description }),
				...(offers.length && { offers }),
				...(diets.length && { suitableForDiet: diets }),
			};
		}),
	})),
});

export const breadcrumbNode = (canonical: string, crumbs: Crumb[], origin: URL): Node => ({
	'@type': 'BreadcrumbList',
	'@id': `${canonical}#breadcrumb`,
	itemListElement: crumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: absolute(crumb.path, origin) })),
});
