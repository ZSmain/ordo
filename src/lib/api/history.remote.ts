import { requireOwnedActivity } from '#lib/server/access.js';
import { timeSession } from '#lib/server/db/schema.js';
import { getRemoteContext } from '#lib/server/remote-context.js';
import type { ManualSessionDto } from '#lib/tracker/dtos.js';
import { query } from '$app/server';
import { fromDate, toCalendarDate, type CalendarDate } from '@internationalized/date';
import { and, asc, desc, eq, gte, isNotNull, lt, sql, sum } from 'drizzle-orm';
import * as v from 'valibot';

const PAGE_SIZE = 20;
const cursor = v.object({ startedAt: v.date(), id: v.pipe(v.number(), v.integer()) });
const positionSchema = v.variant('direction', [
	v.object({ direction: v.literal('initial'), before: v.optional(v.date()) }),
	v.object({ direction: v.picklist(['older', 'newer']), cursor })
]);

function pageBoundary(position: v.InferOutput<typeof positionSchema>) {
	const { startedAt, id } = timeSession;
	if (position.direction === 'initial') {
		return position.before && lt(startedAt, position.before);
	}

	// Match the index order and let Drizzle encode the timestamp in the column's units.
	const key = sql`(${startedAt}, ${id})`;
	const value = sql`(${sql.param(position.cursor.startedAt, startedAt)}, ${position.cursor.id})`;
	return position.direction === 'newer' ? sql`${key} > ${value}` : sql`${key} < ${value}`;
}

function validTimeZone(timeZone: string) {
	try {
		new Intl.DateTimeFormat('en', { timeZone });
		return true;
	} catch {
		return false;
	}
}

export const getSessionsForActivity = query(
	v.object({
		activityId: v.pipe(v.number(), v.integer()),
		timeZone: v.pipe(v.string(), v.maxLength(80), v.check(validTimeZone)),
		position: positionSchema
	}),
	async ({ activityId, timeZone, position }) => {
		const { db, user } = getRemoteContext();
		await requireOwnedActivity(db, user.id, activityId);
		const completed = and(
			eq(timeSession.activityId, activityId),
			eq(timeSession.userId, user.id),
			isNotNull(timeSession.stoppedAt)
		);
		const { startedAt, id } = timeSession;
		const newer = position.direction === 'newer';
		const order = newer ? asc : desc;

		const rows: ManualSessionDto[] = await db
			.select({
				id,
				startedAt,
				activityId: timeSession.activityId,
				stoppedAt: timeSession.stoppedAt,
				duration: timeSession.duration,
				notes: timeSession.notes
			})
			.from(timeSession)
			.where(and(completed, pageBoundary(position)))
			.orderBy(order(startedAt), order(id))
			.limit(PAGE_SIZE + 1)
			.all();
		const more = rows.length > PAGE_SIZE;
		if (more) rows.pop();
		if (newer) rows.reverse();

		// Only the two edge days can be incomplete. Use calendar midnights, including on DST days.
		const edges = new Map<string, CalendarDate>();
		for (const row of [rows[0], rows.at(-1)]) {
			if (!row) continue;
			const date = toCalendarDate(fromDate(row.startedAt, timeZone));
			edges.set(date.toString(), date);
		}
		const totals = await Promise.all(
			[...edges].map(async ([key, date]) => {
				const result = await db
					.select({ duration: sum(timeSession.duration) })
					.from(timeSession)
					.where(
						and(
							completed,
							gte(startedAt, date.toDate(timeZone)),
							lt(startedAt, date.add({ days: 1 }).toDate(timeZone))
						)
					)
					.get();
				return [key, Number(result?.duration ?? 0)] as const;
			})
		);
		return { rows, more, totals: Object.fromEntries(totals) };
	}
);
