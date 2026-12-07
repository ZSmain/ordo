import {
	addDays,
	eachDateKey,
	isDateKey,
	monthBounds,
	parseDateKey,
	toDateKey,
	weekBounds
} from '#lib/goals/index.js';
import { formatDuration } from '#lib/time/index.js';
import { scaleQuantize } from 'd3-scale';

export interface CalendarChartEntry {
	label: string;
	duration: number;
	bucketKey: string;
}

export interface CalendarChartPoint extends CalendarChartEntry {
	date: Date;
}

export interface CalendarHeatmapCell {
	key: string;
	column: number;
	row: number;
	date: Date;
	duration: number;
	goalHit: boolean | null;
}

export interface CalendarHeatmapMonth {
	key: string;
	label: string;
	weekCount: number;
	cells: CalendarHeatmapCell[];
}

/** Keep only daily buckets and turn their date keys into dates. */
export function toCalendarChartPoints(
	chartData: readonly CalendarChartEntry[]
): CalendarChartPoint[] {
	return chartData
		.filter((entry) => entry.bucketKey.length === 10)
		.map((entry) => ({ ...entry, date: parseDateKey(entry.bucketKey) }));
}

export function calendarMaxDuration(points: readonly CalendarChartPoint[]): number {
	return points.reduce((max, point) => Math.max(max, point.duration), 0);
}

export function calendarMinPositiveDuration(points: readonly CalendarChartPoint[]): number {
	let min = Number.POSITIVE_INFINITY;

	for (const point of points) {
		if (point.duration > 0) min = Math.min(min, point.duration);
	}

	return Number.isFinite(min) ? min : 0;
}

export function calendarActiveDays(points: readonly CalendarChartPoint[]): number {
	return points.filter((point) => point.duration > 0).length;
}

/**
 * Map a duration onto the heatmap color range. Returns null when every active
 * day has the same duration, so callers can use the strongest color instead.
 */
export function createCalendarColorScale(
	maxDuration: number,
	minPositiveDuration: number,
	colors: readonly string[]
): ((duration: number) => string) | null {
	if (maxDuration <= 0 || maxDuration === minPositiveDuration) return null;

	const scale = scaleQuantize<string>()
		.domain([minPositiveDuration, maxDuration])
		.range([...colors]);

	return (duration: number) => scale(duration);
}

/**
 * First month that has something to show: the earliest active day, or the
 * earliest day with a goal result when there is no tracked time.
 */
export function getCalendarVisibleStart(
	points: readonly CalendarChartPoint[],
	goalHits: Readonly<Record<string, boolean>>,
	fallback: Date
): Date | null {
	const goalKeys = Object.keys(goalHits);
	if (points.length === 0 && goalKeys.length === 0) return null;

	const candidateDates: Date[] = [];
	for (const point of points) {
		if (point.duration > 0) candidateDates.push(point.date);
	}

	if (candidateDates.length === 0) {
		for (const key of goalKeys) {
			if (isDateKey(key)) candidateDates.push(parseDateKey(key));
		}
	}

	candidateDates.sort((a, b) => a.getTime() - b.getTime());
	const firstActiveDate = candidateDates[0];
	if (!firstActiveDate) return fallback;

	return new Date(firstActiveDate.getFullYear(), firstActiveDate.getMonth(), 1);
}

/**
 * Build one Monday-first grid per month. Weeks come from the same `weekBounds`
 * helper the goal logic uses, so the heatmap cannot disagree with it.
 */
export function buildCalendarMonths(options: {
	points: readonly CalendarChartPoint[];
	goalHits: Readonly<Record<string, boolean>>;
	visibleStart: Date | null;
	yearStart: Date;
	today: Date;
}): CalendarHeatmapMonth[] {
	const { points, goalHits, visibleStart, yearStart, today } = options;
	const hasGoalHits = Object.keys(goalHits).length > 0;
	if (!visibleStart && points.length === 0 && !hasGoalHits) return [];

	const start = visibleStart ?? yearStart;
	const durationByDate = new Map(
		points.map((point) => [toDateKey(point.date), point.duration] as const)
	);
	const months: CalendarHeatmapMonth[] = [];

	for (
		let monthStart = new Date(start.getFullYear(), start.getMonth(), 1);
		monthStart.getTime() <= today.getTime();
		monthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1)
	) {
		const monthStartKey = toDateKey(monthStart);
		const monthEndKey = monthBounds(monthStartKey).end;
		const gridStartKey = weekBounds(monthStartKey).start;
		const gridEndKey = weekBounds(monthEndKey).end;
		const columnByDateKey = new Map<string, number>();
		let weekCount = 0;

		for (
			let weekStartKey = gridStartKey;
			weekStartKey <= gridEndKey;
			weekStartKey = addDays(weekStartKey, 7)
		) {
			weekCount += 1;
			for (const dateKey of eachDateKey(weekStartKey, addDays(weekStartKey, 6))) {
				columnByDateKey.set(dateKey, weekCount);
			}
		}

		const cells: CalendarHeatmapCell[] = eachDateKey(monthStartKey, monthEndKey).map((dateKey) => {
			const date = parseDateKey(dateKey);
			return {
				key: dateKey,
				column: columnByDateKey.get(dateKey) ?? 1,
				row: ((date.getDay() + 6) % 7) + 1,
				date,
				duration: durationByDate.get(dateKey) ?? 0,
				goalHit: dateKey in goalHits ? goalHits[dateKey] : null
			};
		});

		months.push({
			key: monthStartKey.slice(0, 7),
			label: monthStart.toLocaleDateString('en-US', { month: 'short' }),
			weekCount,
			cells
		});
	}

	return months;
}

export function formatCalendarCellTooltip(
	date: Date,
	duration: number,
	goalHit: boolean | null
): string {
	const dateLabel = date.toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric'
	});
	const timePart =
		duration > 0 ? `${dateLabel}: ${formatDuration(duration)}` : `${dateLabel}: No activity`;

	if (goalHit === null) return timePart;
	return `${timePart} · Goal ${goalHit ? 'hit' : 'miss'}`;
}

export function formatCalendarSummaryDate(date: Date | string | null | undefined): string {
	if (!date) return 'No activity yet';
	const value = typeof date === 'string' ? new Date(date) : date;
	if (Number.isNaN(value.getTime())) return 'No activity yet';

	return value.toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric'
	});
}
