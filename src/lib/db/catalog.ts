import { UNCATEGORIZED_CATEGORY_COLOR } from '#lib/constants/category-colors.js';
import {
	getActiveGoal,
	goalsEqual,
	normalizeGoalValues,
	todayDateKey,
	tomorrowDateKey,
	type GoalHistoryEntry,
	type GoalValues
} from '#lib/goals/index.js';
import type {
	ActivityDto,
	ActivityGoalState,
	CategoryDto,
	CategoryWithActivitiesDto,
	DailyActivityDto
} from '#lib/tracker/dtos.js';
import type {
	ActivityCategoryRow,
	ActivityRow,
	CategoryRow,
	GoalHistoryRow
} from '#lib/tracker/rows.js';

export const UNCATEGORIZED_CATEGORY: CategoryDto = {
	id: 0,
	name: 'Uncategorized',
	color: UNCATEGORIZED_CATEGORY_COLOR,
	icon: '📂'
};

const EMPTY_GOALS: GoalValues = { dailyGoal: null, weeklyGoal: null, monthlyGoal: null };

function displayGoalsForActivity(
	entries: readonly GoalHistoryEntry[],
	now: Date = new Date()
): ActivityGoalState {
	const today = todayDateKey(now);
	const tomorrow = tomorrowDateKey(now);
	const current = getActiveGoal(entries, today);
	const tomorrowEntry = entries.find((entry) => entry.startDate === tomorrow);
	if (!tomorrowEntry) {
		return { current, pending: null, effectiveDate: null };
	}
	const pending = normalizeGoalValues(tomorrowEntry);
	if (goalsEqual(pending, current ?? EMPTY_GOALS)) {
		return { current, pending: null, effectiveDate: null };
	}
	return { current, pending, effectiveDate: tomorrow };
}

function groupGoalEntriesByActivity(
	rows: readonly GoalHistoryRow[]
): Map<number, GoalHistoryEntry[]> {
	const byActivity = new Map<number, GoalHistoryEntry[]>();
	for (const row of rows) {
		const entries = byActivity.get(row.activityId) ?? [];
		entries.push({
			startDate: row.startDate,
			dailyGoal: row.dailyGoal,
			weeklyGoal: row.weeklyGoal,
			monthlyGoal: row.monthlyGoal
		});
		byActivity.set(row.activityId, entries);
	}
	return byActivity;
}

export function groupCategoriesByActivity(
	links: readonly ActivityCategoryRow[],
	categoriesById: ReadonlyMap<number, CategoryDto>
): Map<number, CategoryDto[]> {
	const byActivity = new Map<number, CategoryDto[]>();
	for (const link of links) {
		const category = categoriesById.get(link.categoryId);
		if (!category) continue;
		const list = byActivity.get(link.activityId) ?? [];
		if (!list.some((item) => item.id === category.id)) {
			list.push(category);
		}
		byActivity.set(link.activityId, list);
	}
	return byActivity;
}

function sortActivities(rows: ActivityRow[], archived: boolean): ActivityRow[] {
	return [...rows].sort((a, b) =>
		archived
			? a.name.localeCompare(b.name)
			: Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name)
	);
}

function toActivityDto(
	row: ActivityRow,
	categories: CategoryDto[],
	goalEntries: readonly GoalHistoryEntry[]
): ActivityDto {
	return {
		id: row.id,
		name: row.name,
		icon: row.icon,
		favorite: row.favorite,
		archived: row.archived,
		goals: displayGoalsForActivity(goalEntries),
		categories
	};
}

export function assembleCategoriesWithActivities(
	categories: readonly CategoryRow[],
	activities: readonly ActivityRow[],
	activityCategories: readonly ActivityCategoryRow[],
	goalHistory: readonly GoalHistoryRow[],
	archived: boolean
): CategoryWithActivitiesDto[] {
	const categoriesById = new Map<number, CategoryDto>(categories.map((c) => [c.id, c]));
	const categoriesByActivity = groupCategoriesByActivity(activityCategories, categoriesById);
	const goalsByActivity = groupGoalEntriesByActivity(goalHistory);

	const sortedActivities = sortActivities(
		activities.filter((activity) => activity.archived === archived),
		archived
	).map((row) =>
		toActivityDto(row, categoriesByActivity.get(row.id) ?? [], goalsByActivity.get(row.id) ?? [])
	);

	const grouped: CategoryWithActivitiesDto[] = [...categories]
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((category) => ({
			...category,
			activities: sortedActivities.filter((activity) =>
				activity.categories.some((item) => item.id === category.id)
			)
		}));

	const uncategorized = sortedActivities.filter((activity) => activity.categories.length === 0);
	if (uncategorized.length > 0) {
		grouped.push({ ...UNCATEGORIZED_CATEGORY, activities: uncategorized });
	}

	return grouped;
}

export function assembleDailyActivities(
	activities: readonly ActivityRow[],
	activityCategories: readonly ActivityCategoryRow[],
	categories: readonly CategoryRow[]
): DailyActivityDto[] {
	const categoriesById = new Map<number, CategoryDto>(categories.map((c) => [c.id, c]));
	const categoriesByActivity = groupCategoriesByActivity(activityCategories, categoriesById);

	return sortActivities(
		activities.filter((activity) => !activity.archived),
		false
	).map((row) => ({
		id: row.id,
		name: row.name,
		icon: row.icon,
		categories: categoriesByActivity.get(row.id) ?? []
	}));
}
