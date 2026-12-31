import { UNCATEGORIZED_CATEGORY } from './catalog.js';
import type { ActivityRow, CategoryRow, TimeSessionRow } from '#lib/tracker/rows.js';

export type CategoryStat = {
	categoryId: number;
	categoryName: string;
	categoryColor: string;
	categoryIcon: string;
	totalDuration: number;
	sessionCount: number;
};

export type ActivityStat = {
	activityId: number;
	activityName: string;
	activityIcon: string;
	totalDuration: number;
	sessionCount: number;
	categories: Array<{
		categoryId: number;
		categoryName: string;
		categoryColor: string;
		categoryIcon: string;
	}>;
};

export type OverviewStat = {
	totalDuration: number;
	totalSessions: number;
	categoriesWorkedOn: number;
	activitiesWorkedOn: number;
};

function isCountable(session: TimeSessionRow): boolean {
	return session.stoppedAt !== null && (session.duration ?? 0) > 0;
}

export function computeCategoryStats(
	sessions: readonly TimeSessionRow[],
	categoriesByActivity: ReadonlyMap<number, CategoryRow[]>
): CategoryStat[] {
	const statsByCategory = new Map<number, CategoryStat>();

	for (const session of sessions) {
		if (!isCountable(session)) continue;
		const categories = categoriesByActivity.get(session.activityId);
		const sessionCategories =
			categories && categories.length > 0 ? categories : [UNCATEGORIZED_CATEGORY];
		const durationPerCategory = (session.duration ?? 0) / sessionCategories.length;
		for (const category of sessionCategories) {
			let stat = statsByCategory.get(category.id);
			if (!stat) {
				stat = {
					categoryId: category.id,
					categoryName: category.name,
					categoryColor: category.color,
					categoryIcon: category.icon,
					totalDuration: 0,
					sessionCount: 0
				};
				statsByCategory.set(category.id, stat);
			}
			stat.totalDuration += durationPerCategory;
			stat.sessionCount += 1;
		}
	}

	return [...statsByCategory.values()].sort((a, b) => b.totalDuration - a.totalDuration);
}

export function computeActivityStats(
	sessions: readonly TimeSessionRow[],
	activitiesById: ReadonlyMap<number, ActivityRow>,
	categoriesByActivity: ReadonlyMap<number, CategoryRow[]>
): ActivityStat[] {
	const statsByActivity = new Map<number, ActivityStat>();

	for (const session of sessions) {
		if (!isCountable(session)) continue;
		let stat = statsByActivity.get(session.activityId);
		if (!stat) {
			const activity = activitiesById.get(session.activityId);
			stat = {
				activityId: session.activityId,
				activityName: activity?.name ?? '',
				activityIcon: activity?.icon ?? '',
				totalDuration: 0,
				sessionCount: 0,
				categories: (categoriesByActivity.get(session.activityId) ?? []).map((category) => ({
					categoryId: category.id,
					categoryName: category.name,
					categoryColor: category.color,
					categoryIcon: category.icon
				}))
			};
			statsByActivity.set(session.activityId, stat);
		}
		stat.totalDuration += session.duration ?? 0;
		stat.sessionCount += 1;
	}

	return [...statsByActivity.values()].sort((a, b) => b.totalDuration - a.totalDuration);
}

export function computeOverviewStats(
	sessions: readonly TimeSessionRow[],
	categoriesByActivity: ReadonlyMap<number, CategoryRow[]>
): OverviewStat {
	let totalDuration = 0;
	let totalSessions = 0;
	const activityIds = new Set<number>();
	const categoryIds = new Set<number>();

	for (const session of sessions) {
		if (!isCountable(session)) continue;
		totalDuration += session.duration ?? 0;
		totalSessions += 1;
		activityIds.add(session.activityId);
		const categories = categoriesByActivity.get(session.activityId);
		if (categories && categories.length > 0) {
			for (const category of categories) categoryIds.add(category.id);
		} else {
			categoryIds.add(UNCATEGORIZED_CATEGORY.id);
		}
	}

	return {
		totalDuration,
		totalSessions,
		categoriesWorkedOn: categoryIds.size,
		activitiesWorkedOn: activityIds.size
	};
}
