export type CategoryRow = {
	id: number;
	name: string;
	color: string;
	icon: string;
};

export type ActivityRow = {
	id: number;
	name: string;
	icon: string;
	favorite: boolean;
	archived: boolean;
};

export type ActivityCategoryRow = {
	activityId: number;
	categoryId: number;
};

export type GoalHistoryRow = {
	id: number;
	activityId: number;
	dailyGoal: number | null;
	weeklyGoal: number | null;
	monthlyGoal: number | null;
	startDate: string;
};

export type TimeSessionRow = {
	id: number;
	activityId: number;
	startedAt: Date;
	stoppedAt: Date | null;
	duration: number | null;
	isActive: boolean;
	notes: string | null;
};

export type CatalogSnapshot = {
	categories: CategoryRow[];
	activities: ActivityRow[];
	activityCategories: ActivityCategoryRow[];
	goalHistory: GoalHistoryRow[];
};

export function activityCategoryKey(activityId: number, categoryId: number): string {
	return `${activityId}:${categoryId}`;
}
