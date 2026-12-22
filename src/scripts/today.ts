/**
 * Picks today's plate, marks today's hours and says whether the kitchen is
 * open, all by the restaurant's clock. The page is right for any day without it.
 */
import { type Closure, localNow, state, type Week } from '../lib/hours.ts';
import { addDays, comingWeek, DAYS, type Day, nextPlate, type Plates } from '../lib/plates.ts';
import { openLine, opensOn, workday } from '../lib/today.ts';

interface Settings {
	week: Week;
	closures: Closure[];
	timeZone: string;
	clock: 12 | 24;
	locale: string;
}

const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const { week, closures, timeZone, clock, locale }: Settings = JSON.parse(document.getElementById('hours-data')!.textContent!);

const line = document.getElementById('state')!;
const rows = all('.hours tr');
const hours = rows.map((row) => row.lastElementChild!.innerHTML);
const plate = document.querySelector<HTMLElement>('.plate--week');
const meals = all('.plate__meal');
const names = meals.map((meal) => meal.querySelector('.plate__day')?.firstChild);
const weekdays = names.map((name) => name?.nodeValue);
const buttons = all('.day');
const plates: Plates<HTMLElement> = {
	week: Object.fromEntries(meals.filter((meal) => meal.dataset.day).map((meal) => [DAYS[Number(meal.dataset.day)], meal])),
	dates: Object.fromEntries(meals.filter((meal) => meal.dataset.date).map((meal) => [meal.dataset.date, meal])),
};

let today: Day | undefined;
let picked: number | undefined;

/** Shows the next plate there is, today's if it has one, or the one that was picked. A day the restaurant is closed has no plate and no button. */
function serve() {
	if (!plate || !today) return;
	// Without any hours in the settings, no day is open and all of them count.
	const open = (date: string, day: number) => !week.some((ranges) => ranges.length) || opensOn(week, { date, day }, closures);
	const coming = comingWeek(today, plates, open);
	const chosen = picked === undefined ? null : coming[picked];
	if (!chosen) picked = undefined;
	const next = chosen ?? nextPlate(today, plates, open);
	const shown = next?.plate ?? meals.find((meal) => meal.dataset.dish);
	// A week or more away, the name of the day alone would mean the wrong one.
	const far = next && next.days > 6 && new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(addDays(today, next.days).date));
	meals.forEach((meal, i) => {
		meal.classList.toggle('is-on', meal === shown);
		if (names[i]) names[i].nodeValue = (meal === shown && far) || weekdays[i]!;
	});
	shown?.classList.toggle('is-other', !!next?.days);
	for (const button of buttons) {
		const day = Number(button.dataset.day);
		button.hidden = !coming[day];
		// Not `ariaPressed`: Firefox before 119 doesn't have it, or the other ARIA properties.
		button.setAttribute('aria-pressed', String(!far && day === next?.day));
	}
	if (buttons[0]) buttons[0].closest<HTMLElement>('.week')!.hidden = buttons.every((button) => button.hidden);
	plate.hidden = !shown;
	plate.parentElement!.classList.toggle('today--solo', !shown);
}

function update() {
	const now = localNow(timeZone);
	const says = openLine(state(week, now, closures), now, clock, locale);
	if (line.textContent !== says) line.textContent = says;

	const day = workday(week, now, closures);
	if (day.date === today?.date) return;
	today = day;
	const open = opensOn(week, day, closures);
	rows.forEach((row, i) => {
		const here = i === day.day;
		row.dataset.today = String(here);
		here ? row.setAttribute('aria-current', 'date') : row.removeAttribute('aria-current');
		row.lastElementChild!.innerHTML = here && !open ? 'Closed' : hours[i]!;
	});
	for (const closure of all('.closures li')) closure.hidden = closure.dataset.last! < day.date;
	serve();
}

for (const button of buttons) {
	button.addEventListener('click', () => {
		picked = Number(button.dataset.day);
		serve();
	});
}

function tick() {
	update();
	setTimeout(tick, 60000 - (Date.now() % 60000));
}
tick();
// Until this is here, the page goes back to the list of plates: see the short script above the name.
document.documentElement.classList.add('ready');
document.addEventListener('visibilitychange', () => document.hidden || update());
// Not in the page itself, so a screen reader reads changes and not the first look.
for (const el of [line, plate]) el?.setAttribute('aria-live', 'polite');
