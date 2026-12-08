import { UNCATEGORIZED_CATEGORY_COLOR } from '#lib/constants/category-colors.js';
import { activityCategory, category } from '#lib/server/db/schema.js';
import type { CategoryDto } from '#lib/tracker/dtos.js';
import { eq, inArray } from 'drizzle-orm';

export type ActivityCategoryDetails = CategoryDto;

export type ActivityWithCategories<TActivity extends { id: number }> = TActivity & {
	categories: ActivityCategoryDetails[];
};

export type CategoryWithActivities<TActivity extends { categories: ActivityCategoryDetails[] }> =
	CategoryDto & {
		activities: TActivity[];
	};

export const UNCATEGORIZED_ACTIVITY_CATEGORY: ActivityCategoryDetails = {
	id: 0,
	name: 'Uncategorized',
	color: UNCATEGORIZED_CATEGORY_COLOR,
	icon: '📂'
};

type DbReader = Pick<App.Locals['db'], 'select'>;

const D1_IN_LIMIT = 90;

export function chunkIds(ids: number[]): number[][] {
	const chunks: number[][] = [];
	for (let i = 0; i < ids.length; i += D1_IN_LIMIT) {
		chunks.push(ids.slice(i, i + D1_IN_LIMIT));
	}
	return chunks;
}

export async function getCategoriesForActivityIds(
	db: DbReader,
	activityIds: number[]
): Promise<Map<number, ActivityCategoryDetails[]>> {
	if (activityIds.length === 0) {
		return new Map();
	}

	const chunks = chunkIds(activityIds);

	const rowsByChunk = await Promise.all(
		chunks.map((chunk) =>
			db
				.select({
					activityId: activityCategory.activityId,
					categoryId: category.id,
					categoryName: category.name,
					categoryColor: category.color,
					categoryIcon: category.icon
				})
				.from(activityCategory)
				.innerJoin(category, eq(activityCategory.categoryId, category.id))
				.where(inArray(activityCategory.activityId, chunk))
				.all()
		)
	);

	const categoriesByActivityId = new Map<number, ActivityCategoryDetails[]>();

	for (const row of rowsByChunk.flat()) {
		const categories = categoriesByActivityId.get(row.activityId) ?? [];

		if (!categories.some((item) => item.id === row.categoryId)) {
			categories.push({
				id: row.categoryId,
				name: row.categoryName,
				color: row.categoryColor,
				icon: row.categoryIcon
			});
		}

		categoriesByActivityId.set(row.activityId, categories);
	}

	return categoriesByActivityId;
}

export async function getCategoriesForActivityId(
	db: DbReader,
	activityId: number
): Promise<ActivityCategoryDetails[]> {
	return (await getCategoriesForActivityIds(db, [activityId])).get(activityId) ?? [];
}

export function hydrateActivitiesWithCategories<TActivity extends { id: number }>(
	activities: TActivity[],
	categoriesByActivityId: Map<number, ActivityCategoryDetails[]>
): Array<ActivityWithCategories<TActivity>> {
	return activities.map((item) => ({
		...item,
		categories: categoriesByActivityId.get(item.id) ?? []
	}));
}

export function groupActivitiesByCategory<
	TActivity extends { categories: ActivityCategoryDetails[] }
>(categories: CategoryDto[], activities: TActivity[]): Array<CategoryWithActivities<TActivity>> {
	const grouped: Array<CategoryWithActivities<TActivity>> = categories.map((item) => ({
		...item,
		activities: activities.filter((activity) =>
			activity.categories.some((activityCategory) => activityCategory.id === item.id)
		)
	}));

	const uncategorizedActivities = activities.filter((activity) => activity.categories.length === 0);

	if (uncategorizedActivities.length > 0) {
		grouped.push({
			...UNCATEGORIZED_ACTIVITY_CATEGORY,
			activities: uncategorizedActivities
		});
	}

	return grouped;
}

export function getRepresentativeCategory(
	categories: ActivityCategoryDetails[],
	fallback: ActivityCategoryDetails = UNCATEGORIZED_ACTIVITY_CATEGORY
): ActivityCategoryDetails {
	return categories[0] ?? fallback;
}
