import { toDateKey } from '#lib/goals/index.js';
import type { ManualSessionDto } from '#lib/tracker/dtos.js';

export interface SessionHistory {
	rows: ManualSessionDto[];
	totals: Record<string, number>;
	hasOlder: boolean;
	hasNewer: boolean;
}

function newestFirst(a: ManualSessionDto, b: ManualSessionDto) {
	return b.startedAt.getTime() - a.startedAt.getTime() || b.id - a.id;
}

/** Keep the loaded window contiguous so the next cursor never skips a rescheduled session. */
export function changeSession(
	history: SessionHistory,
	original: ManualSessionDto,
	updated?: ManualSessionDto
): SessionHistory {
	const { rows, hasNewer, hasOlder } = history;
	const remaining = rows.filter((row) => row.id !== original.id);
	const totals = { ...history.totals };
	function adjust(row: ManualSessionDto, sign: number) {
		const key = toDateKey(row.startedAt);
		if (totals[key] !== undefined) totals[key] += sign * (row.duration ?? 0);
	}

	adjust(original, -1);
	if (updated?.activityId === original.activityId) {
		adjust(updated, 1);
		const above = hasNewer && newestFirst(updated, rows[0]) < 0;
		const below = hasOlder && newestFirst(updated, rows[rows.length - 1]) > 0;
		if (!above && !below) {
			remaining.push(updated);
			remaining.sort(newestFirst);
		}
	}
	return { ...history, rows: remaining, totals };
}

export function groupSessions({ rows, totals }: SessionHistory) {
	const days: { key: string; sessions: ManualSessionDto[]; duration: number }[] = [];
	for (const row of rows) {
		const key = toDateKey(row.startedAt);
		let day = days.at(-1);
		if (!day || day.key !== key) {
			day = { key, sessions: [], duration: totals[key] ?? 0 };
			days.push(day);
		}
		day.sessions.push(row);
		if (totals[key] === undefined) day.duration += row.duration ?? 0;
	}
	return days;
}
