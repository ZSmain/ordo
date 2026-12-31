import {
	activity,
	activityCategory,
	category,
	goalHistory,
	timeSession
} from '#lib/server/db/schema.js';
import { getRemoteContext } from '#lib/server/remote-context.js';
import type {
	ActivityCategoryRow,
	ActivityRow,
	CategoryRow,
	CatalogSnapshot,
	GoalHistoryRow,
	TimeSessionRow
} from '#lib/tracker/rows.js';
import { query } from '$app/server';
import { and, asc, eq, gte, lt } from 'drizzle-orm';
import * as v from 'valibot';

const isoTimestamp = (label: string) =>
	v.pipe(v.string(), v.isoTimestamp(`${label} must be a valid ISO timestamp`));

export const getCatalogSnapshot = query(async (): Promise<CatalogSnapshot> => {
	const { db, user } = getRemoteContext();
	const userId = user.id;

	const [categories, activities, links, goals] = await Promise.all([
		db
			.select({
				id: category.id,
				name: category.name,
				color: category.color,
				icon: category.icon
			})
			.from(category)
			.where(eq(category.userId, userId))
			.all(),
		db
			.select({
				id: activity.id,
				name: activity.name,
				icon: activity.icon,
				favorite: activity.favorite,
				archived: activity.archived
			})
			.from(activity)
			.where(eq(activity.userId, userId))
			.all(),
		db
			.select({
				activityId: activityCategory.activityId,
				categoryId: activityCategory.categoryId
			})
			.from(activityCategory)
			.innerJoin(activity, eq(activityCategory.activityId, activity.id))
			.where(eq(activity.userId, userId))
			.all(),
		db
			.select({
				id: goalHistory.id,
				activityId: goalHistory.activityId,
				dailyGoal: goalHistory.dailyGoal,
				weeklyGoal: goalHistory.weeklyGoal,
				monthlyGoal: goalHistory.monthlyGoal,
				startDate: goalHistory.startDate
			})
			.from(goalHistory)
			.innerJoin(activity, eq(goalHistory.activityId, activity.id))
			.where(eq(activity.userId, userId))
			.all()
	]);

	return {
		categories: categories satisfies CategoryRow[],
		activities: activities satisfies ActivityRow[],
		activityCategories: links satisfies ActivityCategoryRow[],
		goalHistory: goals satisfies GoalHistoryRow[]
	};
});

export const getSessionsInRange = query(
	v.object({ start: isoTimestamp('Start'), end: isoTimestamp('End') }),
	async ({ start, end }): Promise<TimeSessionRow[]> => {
		const { db, user } = getRemoteContext();
		const userId = user.id;

		return db
			.select({
				id: timeSession.id,
				activityId: timeSession.activityId,
				startedAt: timeSession.startedAt,
				stoppedAt: timeSession.stoppedAt,
				duration: timeSession.duration,
				isActive: timeSession.isActive,
				notes: timeSession.notes
			})
			.from(timeSession)
			.where(
				and(
					eq(timeSession.userId, userId),
					gte(timeSession.startedAt, new Date(start)),
					lt(timeSession.startedAt, new Date(end))
				)
			)
			.orderBy(asc(timeSession.startedAt), asc(timeSession.id))
			.all();
	}
);

export const getActiveSessionRows = query(async (): Promise<TimeSessionRow[]> => {
	const { db, user } = getRemoteContext();

	return db
		.select({
			id: timeSession.id,
			activityId: timeSession.activityId,
			startedAt: timeSession.startedAt,
			stoppedAt: timeSession.stoppedAt,
			duration: timeSession.duration,
			isActive: timeSession.isActive,
			notes: timeSession.notes
		})
		.from(timeSession)
		.where(and(eq(timeSession.userId, user.id), eq(timeSession.isActive, true)))
		.orderBy(asc(timeSession.startedAt), asc(timeSession.id))
		.all();
});
