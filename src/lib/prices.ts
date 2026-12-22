/** One price as it's printed. `amount` is missing when the price is a word. */
export interface Price {
	label?: string;
	text: string;
	amount?: number;
}

const NUMBER = /^\d+(\.\d+)?$/;

interface Currency {
	symbol?: string;
	decimals?: number;
}

/**
 * Reads the `price` of a dish: a number (8.5), a word ("Market price"), or
 * labelled prices separated by commas ("Cup 4.00, Bowl 6.50"). The currency's
 * symbol may be there and isn't printed. If any part of a list has no number,
 * the whole text is printed as it was written.
 */
export function price(value: number | string, { symbol = '', decimals = 2 }: Currency = {}): Price[] {
	const text = String(value).trim();
	const sign = symbol.trim();
	const parts = text.split(',').map((part) => {
		// The symbol can be on either side of the number, with a space or without: "€ 6.50", "6.50€".
		const words = part.trim().split(/\s+/);
		if (sign && words.at(-1) === sign) words.pop();
		let number = words.pop() ?? '';
		if (sign && words.at(-1) === sign) words.pop();
		if (sign && number.startsWith(sign)) number = number.slice(sign.length);
		else if (sign && number.endsWith(sign)) number = number.slice(0, -sign.length);
		const label = words.join(' ');
		return NUMBER.test(number) ? { ...(label && { label }), text: Number(number).toFixed(decimals), amount: Number(number) } : null;
	});
	// One price needs no label, a list of them does.
	return parts.every((part) => part !== null && (parts.length === 1 || part.label)) ? (parts as Price[]) : [{ text }];
}

/** The first amount in a price with more digits after the point than the currency prints. */
export const tooFine = (value: number | string, currency: Currency): number | undefined =>
	price(value, currency).find(({ text, amount }) => amount !== undefined && Number(text) !== amount)?.amount;
