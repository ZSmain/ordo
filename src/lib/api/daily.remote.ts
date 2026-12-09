import { requireOwnedSession } from '#lib/server/access.js';
import {
	getCategoriesForActivityIds,
	hydrateActivitiesWithCategories
} from '#lib/server/activity-catalog.js';
import { activity, timeSession } from '#lib/server/db/schema.js';
import { toManualSessionDto } from '#lib/server/mappers.js';
import { getRemoteContext } from '#lib/server/remote-context.js';
import {
	createManualSession as persistManualSession,
	rescheduleSession as persistRescheduledSession
} from '#lib/server/sessions.js';
import type { DailyActivityDto, DailySessionDto } from '#lib/tracker/dtos.js';
import { SESSION_NOTES_MAX_LENGTH } from '#lib/tracker/session-notes.js';
import { command, query, requested } from '$app/server';
import { and, desc, eq, gte, isNotNull, lt } from 'drizzle-orm';
import * as v from 'valibot';

const isoTimestamp = (label: string) =>
	v.pipe(v.string(), v.isoTimestamp(`${label} must be a valid ISO timestamp`));

export const getActivitiesForUser = query(async (): Promise<DailyActivityDto[]> => {
	const { db, user } = getRemoteContext();
	const userId = user.id;

	const activities: Array<{ id: number; name: string; icon: string }> = await db
		.select({
			id: activity.id,
			name: activity.name,
			icon: activity.icon
		})
		.from(activity)
		.where(and(eq(activity.userId, userId), eq(activity.archived, false)))
		.orderBy(desc(activity.favorite), activity.name)
		.all();

	if (activities.length === 0) {
		return [];
	}

	const categoriesByActivityId = await getCategoriesForActivityIds(
		db,
		activities.map((item) => item.id)
	);

	return hydrateActivitiesWithCategories(activities, categoriesByActivityId);
});

export const createManualSession = command(
	v.object({
		activityId: v.pipe(v.number(), v.minValue(1, 'Activity ID must be valid')),
		startedAt: isoTimestamp('Start time'),
		stoppedAt: isoTimestamp('End time'),
		notes: v.optional(
			v.pipe(
				v.string('Notes must be a string'),
				v.maxLength(
					SESSION_NOTES_MAX_LENGTH,
					`Notes must be ${SESSION_NOTES_MAX_LENGTH} characters or less`
				)
			)
		)
	}),
	async ({ activityId, startedAt, stoppedAt, notes }) => {
		const { db, user } = getRemoteContext();
		const userId = user.id;

		const newSession = await persistManualSession(db, userId, {
			activityId,
			start: new Date(startedAt),
			end: new Date(stoppedAt),
			notes: notes || null
		});

		await refreshDailySessions();

		return toManualSessionDto(newSession);
	}
);

/** Sessions started within [start, end), where the client supplies its local-day bounds. */
export const getSessionsForDate = query(
	v.object({
		start: isoTimestamp('Start'),
		end: isoTimestamp('End')
	}),
	async ({ start, end }): Promise<DailySessionDto[]> => {
		const { db, user } = getRemoteContext();
		const userId = user.id;

		const rangeStart = new Date(start);
		const rangeEnd = new Date(end);

		const sessions: Array<{
			id: number;
			startedAt: Date;
			stoppedAt: Date | null;
			duration: number | null;
			notes: string | null;
			activityId: number;
			activityName: string;
			activityIcon: string;
		}> = await db
			.select({
				id: timeSession.id,
				startedAt: timeSession.startedAt,
				stoppedAt: timeSession.stoppedAt,
				duration: timeSession.duration,
				notes: timeSession.notes,
				activityId: activity.id,
				activityName: activity.name,
				activityIcon: activity.icon
			})
			.from(timeSession)
			.innerJoin(activity, eq(timeSession.activityId, activity.id))
			.where(
				and(
					eq(timeSession.userId, userId),
					gte(timeSession.startedAt, rangeStart),
					lt(timeSession.startedAt, rangeEnd),
					isNotNull(timeSession.stoppedAt)
				)
			)
			.orderBy(timeSession.startedAt)
			.all();

		const categoriesByActivityId = await getCategoriesForActivityIds(db, [
			...new Set(sessions.map((session) => session.activityId))
		]);

		return sessions.map((session) => ({
			id: session.id,
			startedAt: session.startedAt,
			stoppedAt: session.stoppedAt,
			duration: session.duration,
			notes: session.notes,
			activity: {
				id: session.activityId,
				name: session.activityName,
				icon: session.activityIcon
			},
			categories: categoriesByActivityId.get(session.activityId) ?? []
		}));
	}
);

export const updateSession = command(
	v.object({
		sessionId: v.pipe(v.number(), v.minValue(1, 'Session ID must be valid')),
		activityId: v.optional(v.pipe(v.number(), v.minValue(1, 'Activity ID must be valid'))),
		startedAt: isoTimestamp('Start time'),
		stoppedAt: isoTimestamp('End time'),
		notes: v.optional(
			v.pipe(
				v.string('Notes must be a string'),
				v.maxLength(
					SESSION_NOTES_MAX_LENGTH,
					`Notes must be ${SESSION_NOTES_MAX_LENGTH} characters or less`
				)
			)
		)
	}),
	async ({ sessionId, activityId, startedAt, stoppedAt, notes }) => {
		const { db, user } = getRemoteContext();
		const userId = user.id;

		await persistRescheduledSession(db, userId, {
			sessionId,
			activityId,
			start: new Date(startedAt),
			end: new Date(stoppedAt),
			notes: notes || null
		});

		await refreshDailySessions();

		return { success: true };
	}
);

export const deleteSession = command(
	v.object({
		sessionId: v.pipe(v.number(), v.minValue(1, 'Session ID must be valid'))
	}),
	async ({ sessionId }) => {
		const { db, user } = getRemoteContext();
		const userId = user.id;

		await requireOwnedSession(db, userId, sessionId);

		await db.delete(timeSession).where(eq(timeSession.id, sessionId));

		await refreshDailySessions();

		return { success: true };
	}
);

/** Refresh whichever day ranges the client currently has open. */
async function refreshDailySessions() {
	await requested(getSessionsForDate, 1).refreshAll();
}
