const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: string): boolean {
	return DATE_KEY_RE.test(value);
}

/** Format a calendar date as a YYYY-MM-DD key. */
export function formatDateKey(year: number, month: number, day: number): string {
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * The calendar date a moment falls on in the user's local timezone.
 * Date keys describe local days, never UTC days.
 */
export function toDateKey(date: Date): string {
	return formatDateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** Parse a date key into local midnight. */
export function parseDateKey(dateKey: string): Date {
	if (!isDateKey(dateKey)) {
		throw new Error(`Invalid date key: ${dateKey}`);
	}
	const [year, month, day] = dateKey.split('-').map(Number);
	return new Date(year, month - 1, day);
}

export function addDays(dateKey: string, days: number): string {
	const date = parseDateKey(dateKey);
	return toDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

/** The first instant of a date key's local day. */
export function startOfDateKey(dateKey: string): Date {
	return parseDateKey(dateKey);
}

/** The first instant after a date key's local day (exclusive end). */
export function endOfDateKey(dateKey: string): Date {
	return parseDateKey(addDays(dateKey, 1));
}

/** Tomorrow's calendar date in the user's local timezone (goal changes take effect tomorrow). */
export function tomorrowDateKey(now: Date = new Date()): string {
	return addDays(todayDateKey(now), 1);
}

export function todayDateKey(now: Date = new Date()): string {
	return toDateKey(now);
}

export function weekBounds(dateKey: string): { start: string; end: string } {
	const date = parseDateKey(dateKey);
	const day = date.getDay();
	const daysSinceMonday = day === 0 ? 6 : day - 1;
	const start = addDays(dateKey, -daysSinceMonday);
	const end = addDays(start, 6);
	return { start, end };
}

export function monthBounds(dateKey: string): { start: string; end: string } {
	const date = parseDateKey(dateKey);
	const year = date.getFullYear();
	const month = date.getMonth();
	const start = formatDateKey(year, month + 1, 1);
	const end = toDateKey(new Date(year, month + 1, 0));
	return { start, end };
}

export function eachDateKey(start: string, end: string): string[] {
	if (start > end) return [];
	const keys: string[] = [];
	let cursor = start;
	while (cursor <= end) {
		keys.push(cursor);
		cursor = addDays(cursor, 1);
	}
	return keys;
}
