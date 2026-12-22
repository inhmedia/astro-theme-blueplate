/** What the script on the home page works out from the restaurant's clock. */
import { type Closure, type Now, type State, state, time, type Week } from './hours.ts';
import { addDays, type Day } from './plates.ts';

/** Whether anything opens on a day. */
export const opensOn = (week: Week, day: Day, closures: Closure[]): boolean => state(week, { ...day, minutes: 1439 }, closures).kind !== 'closed';

/** The day the restaurant is on. An opening that runs past midnight belongs to the day it started. */
export function workday(week: Week, { day, date, minutes }: Now, closures: Closure[]): Day {
	const yesterday = addDays({ day, date }, -1);
	return state(week, { ...yesterday, minutes: minutes + 1440 }, closures).kind === 'open' ? yesterday : { day, date };
}

/** The line under the restaurant's name, such as "Open now until 3 pm". */
export function openLine(is: State, now: Now, clock: 12 | 24, locale: string): string {
	if (is.kind === 'open') return is.until === undefined ? 'Open now' : `Open now until ${time(is.until, clock)}`;
	if (is.kind === 'later') return `Opens today at ${time(is.at, clock)}`;
	const said = [is.kind === 'done' ? 'Closed now' : 'Closed today'];
	if (is.kind === 'closed' && is.note) said.push(is.note);
	if (is.next) {
		// A week or more away, the name of the day alone would mean the wrong one.
		const format = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', ...(is.next.days > 6 && { month: 'long', day: 'numeric' }) });
		said.push(`Opens ${format.format(new Date(addDays(now, is.next.days).date))} at ${time(is.next.at, clock)}`);
	}
	return said.map((part, i) => (i < said.length - 1 && !/[.!?]$/.test(part) ? `${part}.` : part)).join(' ');
}
