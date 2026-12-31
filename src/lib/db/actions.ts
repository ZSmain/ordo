import {
	createActivity,
	deleteActivity,
	deleteCategory,
	startTimerSession,
	stopTimerSession,
	updateActivity,
	updateSessionNotes
} from '#lib/api/data.remote.js';
import { tomorrowDateKey } from '#lib/goals/index.js';
import {
	activitiesCollection,
	activityCategoriesCollection,
	categoriesCollection,
	goalHistoryCollection,
	refetchCatalog,
	refetchSessions,
	sessionsCollection,
	tempId
} from './collections.js';
import { createOptimisticAction } from '@tanstack/db';
import { activityCategoryKey, type ActivityCategoryRow } from '#lib/tracker/rows.js';

type GoalInput = {
	dailyGoal?: number | null;
	weeklyGoal?: number | null;
	monthlyGoal?: number | null;
};

function hasAnyGoalValue(goals: GoalInput): boolean {
	return goals.dailyGoal != null || goals.weeklyGoal != null || goals.monthlyGoal != null;
}

function goalCommandFields(input: GoalInput) {
	return {
		...(input.dailyGoal !== undefined && { dailyGoal: input.dailyGoal }),
		...(input.weeklyGoal !== undefined && { weeklyGoal: input.weeklyGoal }),
		...(input.monthlyGoal !== undefined && { monthlyGoal: input.monthlyGoal })
	};
}

function deleteLinksWhere(predicate: (link: ActivityCategoryRow) => boolean): void {
	for (const link of activityCategoriesCollection.toArray) {
		if (predicate(link)) {
			activityCategoriesCollection.delete(activityCategoryKey(link.activityId, link.categoryId));
		}
	}
}

function goalValues(goals: GoalInput) {
	return {
		dailyGoal: goals.dailyGoal ?? null,
		weeklyGoal: goals.weeklyGoal ?? null,
		monthlyGoal: goals.monthlyGoal ?? null
	};
}

type CreateActivityInput = GoalInput & {
	name: string;
	icon: string;
	favorite?: boolean;
	categoryIds: number[];
};

export const createActivityAction = createOptimisticAction<CreateActivityInput>({
	onMutate: (input) => {
		const id = tempId();
		activitiesCollection.insert({
			id,
			name: input.name,
			icon: input.icon,
			favorite: input.favorite ?? false,
			archived: false
		});
		for (const categoryId of input.categoryIds) {
			activityCategoriesCollection.insert({ activityId: id, categoryId });
		}
		if (hasAnyGoalValue(input)) {
			goalHistoryCollection.insert({
				id: tempId(),
				activityId: id,
				...goalValues(input),
				startDate: tomorrowDateKey()
			});
		}
	},
	mutationFn: async (input) => {
		await createActivity({
			name: input.name,
			icon: input.icon,
			...(input.favorite !== undefined && { favorite: input.favorite }),
			categoryIds: input.categoryIds,
			...goalCommandFields(input)
		});
		await refetchCatalog();
	}
});

type UpdateActivityInput = GoalInput & {
	id: number;
	name?: string;
	icon?: string;
	archived?: boolean;
	categoryIds?: number[];
	goalsProvided?: boolean;
};

export const updateActivityAction = createOptimisticAction<UpdateActivityInput>({
	onMutate: (input) => {
		if (input.name !== undefined || input.icon !== undefined || input.archived !== undefined) {
			activitiesCollection.update(input.id, (draft) => {
				if (input.name !== undefined) draft.name = input.name;
				if (input.icon !== undefined) draft.icon = input.icon;
				if (input.archived !== undefined) {
					draft.archived = input.archived;
					if (input.archived) draft.favorite = false;
				}
			});
		}

		if (input.categoryIds !== undefined) {
			deleteLinksWhere((link) => link.activityId === input.id);
			for (const categoryId of input.categoryIds) {
				activityCategoriesCollection.insert({
					activityId: input.id,
					categoryId
				});
			}
		}

		const goalsProvided =
			input.goalsProvided ??
			(input.dailyGoal !== undefined ||
				input.weeklyGoal !== undefined ||
				input.monthlyGoal !== undefined);
		if (goalsProvided) {
			const startDate = tomorrowDateKey();
			const values = goalValues(input);
			const existing = goalHistoryCollection.toArray.find(
				(entry) => entry.activityId === input.id && entry.startDate === startDate
			);
			if (existing) {
				goalHistoryCollection.update(existing.id, (draft) => {
					draft.dailyGoal = values.dailyGoal;
					draft.weeklyGoal = values.weeklyGoal;
					draft.monthlyGoal = values.monthlyGoal;
				});
			} else {
				goalHistoryCollection.insert({
					id: tempId(),
					activityId: input.id,
					...values,
					startDate
				});
			}
		}
	},
	mutationFn: async (input) => {
		await updateActivity({
			id: input.id,
			...(input.name !== undefined && { name: input.name }),
			...(input.icon !== undefined && { icon: input.icon }),
			...(input.archived !== undefined && { archived: input.archived }),
			...(input.categoryIds !== undefined && { categoryIds: input.categoryIds }),
			...goalCommandFields(input)
		});
		await refetchCatalog();
	}
});

export const archiveActivityAction = createOptimisticAction<{ id: number; archived: boolean }>({
	onMutate: ({ id, archived }) => {
		activitiesCollection.update(id, (draft) => {
			draft.archived = archived;
			if (archived) draft.favorite = false;
		});
	},
	mutationFn: async ({ id, archived }) => {
		await updateActivity({ id, archived });
		await refetchCatalog();
	}
});

export const deleteActivityAction = createOptimisticAction<{ id: number }>({
	onMutate: ({ id }) => {
		activitiesCollection.delete(id);
		deleteLinksWhere((link) => link.activityId === id);
		for (const entry of goalHistoryCollection.toArray) {
			if (entry.activityId === id) {
				goalHistoryCollection.delete(entry.id);
			}
		}
	},
	mutationFn: async ({ id }) => {
		await deleteActivity({ id });
		await refetchCatalog();
	}
});

export const deleteCategoryAction = createOptimisticAction<{ id: number }>({
	onMutate: ({ id }) => {
		categoriesCollection.delete(id);
		deleteLinksWhere((link) => link.categoryId === id);
	},
	mutationFn: async ({ id }) => {
		await deleteCategory({ id });
		await refetchCatalog();
	}
});

export function calcDurationSeconds(start: Date, end: Date): number {
	return Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000));
}

export const startTimerAction = createOptimisticAction<{ activityId: number }>({
	onMutate: ({ activityId }) => {
		const now = new Date();
		for (const session of sessionsCollection.toArray) {
			if (session.isActive) {
				sessionsCollection.update(session.id, (draft) => {
					draft.isActive = false;
					draft.stoppedAt = now;
					draft.duration = calcDurationSeconds(session.startedAt, now);
				});
			}
		}
		sessionsCollection.insert({
			id: tempId(),
			activityId,
			startedAt: now,
			stoppedAt: null,
			duration: null,
			isActive: true,
			notes: null
		});
	},
	mutationFn: async ({ activityId }) => {
		await startTimerSession({ activityId });
		await refetchSessions();
	}
});

export const updateSessionNotesAction = createOptimisticAction<{
	sessionId: number;
	notes: string;
}>({
	onMutate: ({ sessionId, notes }) => {
		if (!sessionsCollection.has(sessionId)) return;
		sessionsCollection.update(sessionId, (draft) => {
			draft.notes = notes.trim() || null;
		});
	},
	mutationFn: async ({ sessionId, notes }) => {
		await updateSessionNotes({ sessionId, notes });
		await refetchSessions();
	}
});

export const stopTimerAction = createOptimisticAction<{ sessionId: number }>({
	onMutate: ({ sessionId }) => {
		if (!sessionsCollection.has(sessionId)) return;
		const now = new Date();
		sessionsCollection.update(sessionId, (draft) => {
			draft.isActive = false;
			draft.stoppedAt = now;
			draft.duration = calcDurationSeconds(draft.startedAt, now);
		});
	},
	mutationFn: async ({ sessionId }) => {
		await stopTimerSession({ sessionId });
		await refetchSessions();
	}
});
