import { command, query, requested } from '$app/server';
import { error } from '@sveltejs/kit';
import { and, eq, isNotNull } from 'drizzle-orm';
import * as v from 'valibot';
import {
	getArchivedCategoriesWithActivities,
	getCategoriesWithActivities
} from '#lib/api/data.remote.js';
import { DEFAULT_ACTIVITY_EMOJI, DEFAULT_CATEGORY_EMOJI } from '#lib/constants/emojis.js';
import { toDateKey } from '#lib/goals/index.js';
import {
	UNCATEGORIZED_ACTIVITY_CATEGORY,
	getCategoriesForActivityIds
} from '#lib/server/activity-catalog.js';
import {
	formatCsv,
	formatDateTime,
	formatDurationHMS,
	parseCategories,
	parseCsv,
	parseDateTime
} from '#lib/server/csv.js';
import {
	activity,
	activityCategory,
	category,
	timeSession
} from '#lib/server/db/schema.js';
import { getRemoteContext } from '#lib/server/remote-context.js';
import { getSessionsForDate } from '#lib/api/daily.remote.js';
import { DEFAULT_CATEGORY_COLOR } from '#lib/constants/category-colors.js';

export const exportSessionsCsv = query(async () => {
	const { db, user } = getRemoteContext();

	const rows = await db
		.select({
			activityName: activity.name,
			startedAt: timeSession.startedAt,
			stoppedAt: timeSession.stoppedAt,
			duration: timeSession.duration,
			notes: timeSession.notes,
			activityId: activity.id
		})
		.from(timeSession)
		.innerJoin(activity, eq(timeSession.activityId, activity.id))
		.where(and(eq(timeSession.userId, user.id), isNotNull(timeSession.stoppedAt)))
		.orderBy(timeSession.startedAt)
		.all();

	const categoriesByActivityId = await getCategoriesForActivityIds(
		db,
		[...new Set(rows.map((row: { activityId: number }) => row.activityId))] as number[]
	);

	const csv = formatCsv(
		rows.map((row: {
				activityName: string;
				startedAt: Date;
				stoppedAt: Date | null;
				duration: number | null;
				notes: string | null;
				activityId: number;
			}) => {
			const startedAt = row.startedAt;
			const stoppedAt = row.stoppedAt as Date;
			const durationSeconds =
				row.duration ?? Math.max(0, Math.floor((stoppedAt.getTime() - startedAt.getTime()) / 1000));
			const categories = (categoriesByActivityId.get(row.activityId) ?? [])
				.map((c) => c.name)
				.join(', ');

			return {
				activityName: row.activityName,
				timeStarted: formatDateTime(startedAt),
				timeEnded: formatDateTime(stoppedAt),
				comment: row.notes ?? '',
				categories,
				duration: formatDurationHMS(durationSeconds),
				durationMinutes: String(Math.floor(durationSeconds / 60))
			};
		})
	);

	return {
		filename: `ordo-sessions-${toDateKey(new Date())}.csv`,
		csv
	};
});

export const importSessionsCsv = command(
	v.object({
		csv: v.pipe(v.string(), v.minLength(1, 'CSV content is required'))
	}),
	async ({ csv }) => {
		const { db, user } = getRemoteContext();
		const userId = user.id;

		let records;
		try {
			records = parseCsv(csv);
		} catch (cause) {
			error(400, cause instanceof Error ? cause.message : 'Invalid CSV file');
		}

		if (records.length === 0) {
			return { imported: 0, skipped: 0, activitiesCreated: 0, categoriesCreated: 0 };
		}

		const existingCategories = await db
			.select({ id: category.id, name: category.name })
			.from(category)
			.where(eq(category.userId, userId))
			.all();
		const categoryByName = new Map<string, { id: number; name: string }>(
			existingCategories.map((c: { id: number; name: string }) => [c.name.trim().toLowerCase(), c])
		);

		const existingActivities = await db
			.select({ id: activity.id, name: activity.name })
			.from(activity)
			.where(eq(activity.userId, userId))
			.all();
		const activityByName = new Map<string, { id: number; name: string }>(
			existingActivities.map((a: { id: number; name: string }) => [a.name.trim().toLowerCase(), a])
		);

		const existingSessions = await db
			.select({
				activityId: timeSession.activityId,
				startedAt: timeSession.startedAt,
				stoppedAt: timeSession.stoppedAt
			})
			.from(timeSession)
			.where(eq(timeSession.userId, userId))
			.all();
		const sessionKey = (activityId: number, startedAt: Date, stoppedAt: Date) =>
			`${activityId}:${startedAt.getTime()}:${stoppedAt.getTime()}`;
		const existingSessionKeys = new Set(
			existingSessions
				.filter(
					(s: { activityId: number; startedAt: Date; stoppedAt: Date | null }): s is {
						activityId: number;
						startedAt: Date;
						stoppedAt: Date;
					} => s.stoppedAt !== null
				)
				.map((s: { activityId: number; startedAt: Date; stoppedAt: Date }) => sessionKey(s.activityId, s.startedAt, s.stoppedAt))
		);

		const activityCategoryRows = await db
			.select({
				activityId: activityCategory.activityId,
				categoryId: activityCategory.categoryId
			})
			.from(activityCategory)
			.innerJoin(activity, eq(activityCategory.activityId, activity.id))
			.where(eq(activity.userId, userId))
			.all();
		const activityCategorySet = new Set(
			activityCategoryRows.map((r: { activityId: number; categoryId: number }) => `${r.activityId}:${r.categoryId}`)
		);

		let imported = 0;
		let skipped = 0;
		let activitiesCreated = 0;
		let categoriesCreated = 0;

		for (const record of records) {
			const activityName = record.activityName.trim();
			const startedAt = parseDateTime(record.timeStarted);
			const stoppedAt = parseDateTime(record.timeEnded);

			if (!activityName || !startedAt || !stoppedAt) {
				skipped++;
				continue;
			}
			if (stoppedAt <= startedAt) {
				skipped++;
				continue;
			}

			const activityKey = activityName.toLowerCase();
			let act = activityByName.get(activityKey);
			if (!act) {
				const created = await db
					.insert(activity)
					.values({
						name: activityName,
						icon: DEFAULT_ACTIVITY_EMOJI,
						userId
					})
					.returning({ id: activity.id, name: activity.name })
					.get();
				if (!created) {
					skipped++;
					continue;
				}
				act = created;
				activityByName.set(activityKey, created);
				activitiesCreated++;
			}
			if (!act) {
				skipped++;
				continue;
			}

			const categoryNames = parseCategories(record.categories).filter(
				(name) => name.trim().toLowerCase() !== UNCATEGORIZED_ACTIVITY_CATEGORY.name.toLowerCase()
			);
			for (const catName of categoryNames) {
				const catKey = catName.toLowerCase();
				let cat = categoryByName.get(catKey);
				if (!cat) {
					const created = await db
						.insert(category)
						.values({
							name: catName,
							color: DEFAULT_CATEGORY_COLOR,
							icon: DEFAULT_CATEGORY_EMOJI,
							userId
						})
						.returning({ id: category.id, name: category.name })
						.get();
					if (!created) continue;
					cat = created;
					categoryByName.set(catKey, created);
					categoriesCreated++;
				}
				if (!cat) continue;

				const linkKey = `${act.id}:${cat.id}`;
				if (!activityCategorySet.has(linkKey)) {
					await db
						.insert(activityCategory)
						.values({ activityId: act.id, categoryId: cat.id })
						.onConflictDoNothing();
					activityCategorySet.add(linkKey);
				}
			}

			const key = sessionKey(act.id, startedAt, stoppedAt);
			if (existingSessionKeys.has(key)) {
				skipped++;
				continue;
			}

			const durationSeconds = Math.max(
				1,
				Math.floor((stoppedAt.getTime() - startedAt.getTime()) / 1000)
			);

			await db.insert(timeSession).values({
				activityId: act.id,
				userId,
				startedAt,
				stoppedAt,
				duration: durationSeconds,
				isActive: false,
				notes: record.comment?.trim() ? record.comment : null
			});

			existingSessionKeys.add(key);
			imported++;
		}

		await Promise.all([
			getCategoriesWithActivities().refresh(),
			getArchivedCategoriesWithActivities().refresh(),
			requested(getSessionsForDate, 1).refreshAll()
		]);

		return { imported, skipped, activitiesCreated, categoriesCreated };
	}
);
