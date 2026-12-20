import * as t from 'drizzle-orm/sqlite-core';
import { sqliteTable as table } from 'drizzle-orm/sqlite-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-valibot';
import * as v from 'valibot';
import { SESSION_NOTES_MAX_LENGTH } from '#lib/tracker/session-notes.js';
import { user } from './auth.schema';
import { timestamps } from './columns.helpers';

export const category = table('category', {
	id: t.integer('id').primaryKey({ autoIncrement: true }),
	name: t.text('name').notNull(),
	color: t.text('color').notNull(),
	icon: t.text('icon').notNull(),
	userId: t
		.text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),

	...timestamps
});

export const activity = table('activity', {
	id: t.integer('id').primaryKey({ autoIncrement: true }),
	name: t.text('name').notNull(),
	icon: t.text('icon').notNull(),
	favorite: t.integer('favorite', { mode: 'boolean' }).default(false).notNull(),
	archived: t.integer('archived', { mode: 'boolean' }).default(false).notNull(),
	userId: t
		.text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),

	...timestamps
});

/**
 * Goal history for an activity. Each row is a goal value set that becomes active
 * on `startDate` (YYYY-MM-DD). The previous entry ends the day before.
 * Changes take effect tomorrow so a calendar day has exactly one active goal.
 */
export const goalHistory = table(
	'goal_history',
	{
		id: t.integer('id').primaryKey({ autoIncrement: true }),
		activityId: t
			.integer('activity_id')
			.notNull()
			.references(() => activity.id, { onDelete: 'cascade' }),
		dailyGoal: t.integer('daily_goal'),
		weeklyGoal: t.integer('weekly_goal'),
		monthlyGoal: t.integer('monthly_goal'),
		startDate: t.text('start_date').notNull(),

		...timestamps
	},
	(table) => [t.unique().on(table.activityId, table.startDate)]
);

export const activityCategory = table(
	'activity_category',
	{
		id: t.integer('id').primaryKey({ autoIncrement: true }),
		activityId: t
			.integer('activity_id')
			.notNull()
			.references(() => activity.id, { onDelete: 'cascade' }),
		categoryId: t
			.integer('category_id')
			.notNull()
			.references(() => category.id, { onDelete: 'cascade' }),

		...timestamps
	},
	(table) => [t.unique().on(table.activityId, table.categoryId)]
);

export const timeSession = table(
	'time_session',
	{
		id: t.integer('id').primaryKey({ autoIncrement: true }),
		activityId: t
			.integer('activity_id')
			.notNull()
			.references(() => activity.id, { onDelete: 'cascade' }),
		userId: t
			.text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		startedAt: t
			.integer('started_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date()),
		stoppedAt: t.integer('stopped_at', { mode: 'timestamp' }),
		duration: t.integer('duration'),
		isActive: t.integer('is_active', { mode: 'boolean' }).default(true).notNull(),
		notes: t.text('notes'),

		...timestamps
	},
	(table) => [
		t.index('time_session_activity_history').on(table.activityId, table.startedAt, table.id)
	]
);

export const insertCategorySchema = createInsertSchema(category, {
	name: v.pipe(
		v.string('Category name must be a string'),
		v.minLength(1, 'Category name is required'),
		v.maxLength(50, 'Category name must be 50 characters or less')
	),
	color: v.pipe(
		v.string('Color must be a string'),
		v.regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex color (e.g., #FF5733)')
	),
	icon: v.pipe(
		v.string('Icon must be a string'),
		v.minLength(1, 'Icon is required'),
		v.maxLength(10, 'Icon must be 10 characters or less')
	),
	userId: v.pipe(v.string('User ID must be a string'), v.minLength(1, 'User ID is required'))
});

export const selectCategorySchema = createSelectSchema(category);

export const insertActivitySchema = createInsertSchema(activity, {
	name: v.pipe(
		v.string('Activity name must be a string'),
		v.minLength(1, 'Activity name is required'),
		v.maxLength(100, 'Activity name must be 100 characters or less')
	),
	icon: v.pipe(
		v.string('Icon must be a string'),
		v.minLength(1, 'Icon is required'),
		v.maxLength(10, 'Icon must be 10 characters or less')
	),
	favorite: v.optional(v.boolean('Favorite must be a boolean')),
	archived: v.optional(v.boolean('Archived must be a boolean')),
	userId: v.pipe(v.string('User ID must be a string'), v.minLength(1, 'User ID is required'))
});

export const selectActivitySchema = createSelectSchema(activity);

const optionalGoalMinutes = v.optional(
	v.nullable(
		v.pipe(v.number('Goal must be a number'), v.minValue(1, 'Goal must be at least 1 minute'))
	)
);

export const insertGoalHistorySchema = createInsertSchema(goalHistory, {
	activityId: v.pipe(
		v.number('Activity ID must be a number'),
		v.minValue(1, 'Activity ID must be a valid activity')
	),
	dailyGoal: optionalGoalMinutes,
	weeklyGoal: optionalGoalMinutes,
	monthlyGoal: optionalGoalMinutes,
	startDate: v.pipe(
		v.string('Start date must be a string'),
		v.regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD')
	)
});

export const selectGoalHistorySchema = createSelectSchema(goalHistory);

export const activityGoalFieldsSchema = v.object({
	dailyGoal: optionalGoalMinutes,
	weeklyGoal: optionalGoalMinutes,
	monthlyGoal: optionalGoalMinutes
});

export const insertActivityWithCategoriesSchema = v.object({
	...insertActivitySchema.entries,
	categoryIds: v.pipe(
		v.array(v.number('Category ID must be a number')),
		v.minLength(1, 'At least one category is required')
	)
});

export const insertTimeSessionSchema = createInsertSchema(timeSession, {
	activityId: v.pipe(
		v.number('Activity ID must be a number'),
		v.minValue(1, 'Activity ID must be a valid activity')
	),
	userId: v.pipe(v.string('User ID must be a string'), v.minLength(1, 'User ID is required')),
	duration: v.optional(
		v.pipe(
			v.number('Duration must be a number'),
			v.minValue(1, 'Duration must be at least 1 second')
		)
	),
	notes: v.optional(
		v.pipe(
			v.string('Notes must be a string'),
			v.maxLength(
				SESSION_NOTES_MAX_LENGTH,
				`Notes must be ${SESSION_NOTES_MAX_LENGTH} characters or less`
			)
		)
	)
});

export const selectTimeSessionSchema = createSelectSchema(timeSession);

export const insertActivityCategorySchema = createInsertSchema(activityCategory, {
	activityId: v.pipe(
		v.number('Activity ID must be a number'),
		v.minValue(1, 'Activity ID must be a valid activity')
	),
	categoryId: v.pipe(
		v.number('Category ID must be a number'),
		v.minValue(1, 'Category ID must be a valid category')
	)
});

export const selectActivityCategorySchema = createSelectSchema(activityCategory);

export type InsertCategory = v.InferInput<typeof insertCategorySchema>;
export type SelectCategory = v.InferOutput<typeof selectCategorySchema>;
export type InsertActivity = v.InferInput<typeof insertActivitySchema>;
export type SelectActivity = v.InferOutput<typeof selectActivitySchema>;
export type InsertActivityWithCategories = v.InferInput<typeof insertActivityWithCategoriesSchema>;
export type InsertTimeSession = v.InferInput<typeof insertTimeSessionSchema>;
export type SelectTimeSession = v.InferOutput<typeof selectTimeSessionSchema>;
export type InsertActivityCategory = v.InferInput<typeof insertActivityCategorySchema>;
export type SelectActivityCategory = v.InferOutput<typeof selectActivityCategorySchema>;
export type InsertGoalHistory = v.InferInput<typeof insertGoalHistorySchema>;
export type SelectGoalHistory = v.InferOutput<typeof selectGoalHistorySchema>;
export type ActivityGoalFields = v.InferInput<typeof activityGoalFieldsSchema>;

export * from './auth.schema';
