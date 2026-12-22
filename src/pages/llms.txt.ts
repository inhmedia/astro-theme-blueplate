/** llms.txt: the facts and a map of the site for language models (https://llmstxt.org). */
import type { APIRoute } from 'astro';
import { getMenus, getPages, week } from '../lib/content';
import { menuPath } from '../lib/schema';
import { site } from '../lib/settings';
import { closureText, excerpt, hoursText, list, weekdays } from '../lib/text';
import { absolute } from '../lib/urls';

export const GET: APIRoute = async ({ site: origin = new URL(site.url) }) => {
	const { street, locality, region, postalCode, country } = site.address;
	const menus = await getMenus();
	const pages = (await getPages()).filter((page) => !page.data.noindex);
	const lines = [
		`# ${site.title}`,
		'',
		`> ${site.description}`,
		'',
		`- Address: ${[street, locality, [region, postalCode].filter(Boolean).join(' '), country].filter(Boolean).join(', ')}`,
		...(site.phone ? [`- Phone: ${site.phone}`] : []),
		`- Hours (${site.timeZone}): ${weekdays.map((name, day) => `${name} ${list(hoursText(week[day]!, site.clock)).toLowerCase()}`).join('; ')}`,
		...site.closures.map((closure) => `- ${closureText(closure, site.locale)}`),
		'',
		'## Menus',
		'',
		...menus.map((menu) => `- [${menu.data.name}](${absolute(menuPath(menu), origin)}): ${menu.data.note ? `${menu.data.note}. ` : ''}${menu.data.sections.map((section) => section.name).join(', ')}`),
		...(menus.length ? [''] : [`- [Menu](${absolute('/menu/', origin)})`, '']),
		...(pages.length ? ['## Pages', '', ...pages.map(({ id, data, body }) => [`- [${data.title}](${absolute(`/${id}/`, origin)})`, data.description ?? excerpt(body)].filter(Boolean).join(': ')), ''] : []),
	];
	return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
