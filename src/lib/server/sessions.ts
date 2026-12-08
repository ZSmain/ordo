import { error } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { requireOwnedActivity, requireOwnedSession } from './access.js';
import { timeSession } from './db/schema.js';

type Db = App.Locals['db'];

/** Single duration formula for the whole session lifecycle. Floor so we never over-credit. */
export function calcDurationSeconds(start: Date, end: Date): number {
	return Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000));
}

function assertValidRange(start: Date, end: Date, now: Date): void {
	if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
		throw new Error('Start and end times must be valid dates');
	}

	if (end <= start) {
		throw new Error('End time must be after start time');
	}

	if (start > now) {
		throw new Error('Start time cannot be in the future');
	}

	if (end > now) {
		throw new Error('End time cannot be in the future');
	}
}

async function closeSession(db: Db, session: { id: number; startedAt: Date }, now: Date) {
	return await db
		.update(timeSession)
		.set({
			stoppedAt: now,
			duration: calcDurationSeconds(session.startedAt, now),
			isActive: false,
			updatedAt: now
		})
		.where(eq(timeSession.id, session.id))
		.returning()
		.get();
}

function assertTrackableActivity(activityRow: { archived: boolean }): void {
	if (activityRow.archived) {
		error(400, 'Cannot track time for an archived activity');
	}
}

export async function createManualSession(
	db: Db,
	userId: string,
	input: { activityId: number; start: Date; end: Date; notes?: string | null; now?: Date }
) {
	const now = input.now ?? new Date();
	assertValidRange(input.start, input.end, now);

	const ownedActivity = await requireOwnedActivity(db, userId, input.activityId);
	assertTrackableActivity(ownedActivity);

	return await db
		.insert(timeSession)
		.values({
			activityId: input.activityId,
			userId,
			startedAt: input.start,
			stoppedAt: input.end,
			duration: calcDurationSeconds(input.start, input.end),
			isActive: false,
			notes: input.notes || null
		})
		.returning()
		.get();
}

export async function rescheduleSession(
	db: Db,
	userId: string,
	input: {
		sessionId: number;
		activityId?: number;
		start: Date;
		end: Date;
		notes?: string | null;
		now?: Date;
	}
) {
	const now = input.now ?? new Date();
	assertValidRange(input.start, input.end, now);

	const existingSession = await requireOwnedSession(db, userId, input.sessionId);

	if (input.activityId !== undefined && input.activityId !== existingSession.activityId) {
		const ownedActivity = await requireOwnedActivity(db, userId, input.activityId);
		assertTrackableActivity(ownedActivity);
	}

	return await db
		.update(timeSession)
		.set({
			...(input.activityId !== undefined ? { activityId: input.activityId } : {}),
			startedAt: input.start,
			stoppedAt: input.end,
			duration: calcDurationSeconds(input.start, input.end),
			isActive: false,
			notes: input.notes?.trim() || null,
			updatedAt: now
		})
		.where(eq(timeSession.id, input.sessionId))
		.returning()
		.get();
}

export async function startActiveSession(
	db: Db,
	userId: string,
	input: { activityId: number; now?: Date }
) {
	const now = input.now ?? new Date();

	const ownedActivity = await requireOwnedActivity(db, userId, input.activityId);
	assertTrackableActivity(ownedActivity);

	const activeSessions = await db
		.select()
		.from(timeSession)
		.where(and(eq(timeSession.userId, userId), eq(timeSession.isActive, true)))
		.all();

	for (const session of activeSessions) {
		await closeSession(db, session, now);
	}

	return await db
		.insert(timeSession)
		.values({
			activityId: input.activityId,
			userId,
			startedAt: now,
			isActive: true
		})
		.returning()
		.get();
}

export async function stopActiveSession(
	db: Db,
	userId: string,
	input: { sessionId: number; now?: Date }
) {
	const now = input.now ?? new Date();

	const session = await requireOwnedSession(db, userId, input.sessionId);

	if (session.stoppedAt || !session.isActive) {
		error(404, 'Active session not found');
	}

	return await closeSession(db, session, now);
}

export async function updateSessionNotes(
	db: Db,
	userId: string,
	input: { sessionId: number; notes: string | null }
) {
	await requireOwnedSession(db, userId, input.sessionId);

	return await db
		.update(timeSession)
		.set({
			notes: input.notes?.trim() || null,
			updatedAt: new Date()
		})
		.where(and(eq(timeSession.id, input.sessionId), eq(timeSession.userId, userId)))
		.returning()
		.get();
}
