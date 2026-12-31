import * as v from 'valibot';

export const categorySchema = v.object({
	id: v.number(),
	name: v.string(),
	color: v.string(),
	icon: v.string()
});

export const activitySchema = v.object({
	id: v.number(),
	name: v.string(),
	icon: v.string(),
	favorite: v.boolean(),
	archived: v.boolean()
});

export const activityCategorySchema = v.object({
	activityId: v.number(),
	categoryId: v.number()
});

const nullableGoal = v.nullable(v.number());

export const goalHistorySchema = v.object({
	id: v.number(),
	activityId: v.number(),
	dailyGoal: nullableGoal,
	weeklyGoal: nullableGoal,
	monthlyGoal: nullableGoal,
	startDate: v.string()
});

export const timeSessionSchema = v.object({
	id: v.number(),
	activityId: v.number(),
	startedAt: v.date(),
	stoppedAt: v.nullable(v.date()),
	duration: v.nullable(v.number()),
	isActive: v.boolean(),
	notes: v.nullable(v.string())
});
