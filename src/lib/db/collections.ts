import {
	archiveActivity,
	createActivity,
	createCategory,
	deleteActivity,
	deleteCategory,
	setActivityFavorite,
	updateActivity,
	updateCategory,
	updateSessionNotes
} from '#lib/api/data.remote.js';
import { createManualSession, deleteSession, updateSession } from '#lib/api/daily.remote.js';
import {
	getActiveSessionRows,
	getCatalogSnapshot,
	getSessionsInRange
} from '#lib/api/sync.remote.js';
import {
	activityCategorySchema,
	activitySchema,
	categorySchema,
	goalHistorySchema,
	timeSessionSchema
} from './schemas.js';
import type {
	ActivityCategoryRow,
	ActivityRow,
	CategoryRow,
	CatalogSnapshot,
	GoalHistoryRow,
	TimeSessionRow
} from '#lib/tracker/rows.js';
import { activityCategoryKey } from '#lib/tracker/rows.js';
import { BasicIndex, createCollection, parseLoadSubsetOptions } from '@tanstack/db';
import { QueryClient } from '@tanstack/query-core';
import { queryCollectionOptions } from '@tanstack/query-db-collection';

const isBrowser = typeof window !== 'undefined';

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 30_000
		}
	}
});

async function fetchCatalogSnapshot(): Promise<CatalogSnapshot> {
	return await getCatalogSnapshot();
}

const catalogQuery = {
	queryKey: ['catalog'],
	queryFn: fetchCatalogSnapshot,
	queryClient,
	enabled: isBrowser,
	startSync: isBrowser
};

function toDate(value: unknown): Date | undefined {
	if (value instanceof Date) return value;
	if (typeof value === 'string' || typeof value === 'number') {
		const date = new Date(value);
		return Number.isNaN(date.getTime()) ? undefined : date;
	}
	return undefined;
}

async function fetchRequestedSessions(ctx: {
	meta?: Record<string, unknown> | null;
}): Promise<TimeSessionRow[]> {
	const subset = parseLoadSubsetOptions(
		ctx.meta?.loadSubsetOptions as Parameters<typeof parseLoadSubsetOptions>[0]
	);
	const raw = (ctx.meta?.loadSubsetOptions ?? {}) as { offset?: number };
	const offset = raw.offset ?? 0;

	let rangeStart: Date | undefined;
	let rangeEnd: Date | undefined;
	let activeOnly = false;
	let activityId: number | undefined;

	for (const filter of subset.filters) {
		const field = filter.field.join('.');
		if (field === 'startedAt') {
			const value = toDate(filter.value);
			if (!value) continue;
			if (filter.operator === 'gte' || filter.operator === 'gt') {
				rangeStart = value;
			} else if (filter.operator === 'lt') {
				rangeEnd = value;
			} else if (filter.operator === 'lte') {
				rangeEnd = new Date(value.getTime() + 1);
			}
		} else if (field === 'isActive' && filter.operator === 'eq') {
			activeOnly = filter.value === true;
		} else if (field === 'activityId' && filter.operator === 'eq') {
			activityId = typeof filter.value === 'number' ? filter.value : undefined;
		}
	}

	let rows: TimeSessionRow[];
	if (activeOnly) {
		rows = await getActiveSessionRows();
	} else {
		rows = await getSessionsInRange({
			start: (rangeStart ?? new Date(0)).toISOString(),
			end: (rangeEnd ?? new Date('2100-01-01T00:00:00.000Z')).toISOString()
		});
	}

	if (activityId !== undefined) {
		rows = rows.filter((row) => row.activityId === activityId);
	}

	const firstSort = subset.sorts[0];
	const sortsByStartDesc =
		firstSort && firstSort.field.join('.') === 'startedAt' && firstSort.direction === 'desc';
	if (sortsByStartDesc) {
		rows = [...rows].reverse();
	}

	if (offset > 0 || subset.limit !== undefined) {
		rows = rows.slice(offset, subset.limit === undefined ? undefined : offset + subset.limit);
	}

	return rows;
}

export const categoriesCollection = createCollection(
	queryCollectionOptions({
		...catalogQuery,
		id: 'categories',
		select: (snapshot: CatalogSnapshot) => snapshot.categories,
		getKey: (category) => category.id,
		schema: categorySchema,
		onInsert: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				const row = mutation.modified;
				await createCategory({ name: row.name, color: row.color, icon: row.icon });
			}
			await collection.utils.refetch();
		},
		onUpdate: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				const changes = mutation.changes;
				await updateCategory({
					id: mutation.original.id,
					...(changes.name !== undefined && { name: changes.name }),
					...(changes.color !== undefined && { color: changes.color }),
					...(changes.icon !== undefined && { icon: changes.icon })
				});
			}
			await collection.utils.refetch();
		},
		onDelete: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				await deleteCategory({ id: mutation.original.id });
			}
			await collection.utils.refetch();
		}
	})
);

export const activitiesCollection = createCollection(
	queryCollectionOptions({
		...catalogQuery,
		id: 'activities',
		select: (snapshot: CatalogSnapshot) => snapshot.activities,
		getKey: (activity) => activity.id,
		schema: activitySchema,
		onInsert: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				const row = mutation.modified;
				await createActivity({
					name: row.name,
					icon: row.icon,
					favorite: row.favorite,
					archived: row.archived
				});
			}
			await collection.utils.refetch();
		},
		onUpdate: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				const changes = mutation.changes;
				if (changes.name !== undefined || changes.icon !== undefined) {
					await updateActivity({
						id: mutation.original.id,
						...(changes.name !== undefined && { name: changes.name }),
						...(changes.icon !== undefined && { icon: changes.icon })
					});
				}
				if (changes.favorite !== undefined) {
					await setActivityFavorite({
						id: mutation.original.id,
						favorite: changes.favorite
					});
				}
				if (changes.archived !== undefined) {
					await archiveActivity({
						id: mutation.original.id,
						archived: changes.archived
					});
				}
			}
			await collection.utils.refetch();
		},
		onDelete: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				await deleteActivity({ id: mutation.original.id });
			}
			await collection.utils.refetch();
		}
	})
);

export const activityCategoriesCollection = createCollection(
	queryCollectionOptions({
		...catalogQuery,
		id: 'activityCategories',
		select: (snapshot: CatalogSnapshot) => snapshot.activityCategories,
		getKey: (link) => activityCategoryKey(link.activityId, link.categoryId),
		schema: activityCategorySchema
	})
);

export const goalHistoryCollection = createCollection(
	queryCollectionOptions({
		...catalogQuery,
		id: 'goalHistory',
		select: (snapshot: CatalogSnapshot) => snapshot.goalHistory,
		getKey: (entry) => entry.id,
		schema: goalHistorySchema
	})
);

export const sessionsCollection = createCollection(
	queryCollectionOptions({
		id: 'sessions',
		queryKey: ['sessions'],
		queryFn: fetchRequestedSessions,
		queryClient,
		getKey: (session) => session.id,
		schema: timeSessionSchema,
		enabled: isBrowser,
		startSync: false,
		syncMode: 'on-demand',
		onInsert: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				const row = mutation.modified;
				if (!row.stoppedAt) {
					throw new Error('A stopped session requires an end time');
				}
				const created = await createManualSession({
					activityId: row.activityId,
					startedAt: row.startedAt.toISOString(),
					stoppedAt: row.stoppedAt.toISOString(),
					notes: row.notes ?? undefined
				});
				await collection.utils.writeInsert({ ...created, isActive: false });
			}
		},
		onUpdate: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				const row = mutation.modified;
				if (row.isActive) {
					const updated = await updateSessionNotes({
						sessionId: mutation.original.id,
						notes: row.notes ?? ''
					});
					await collection.utils.writeUpdate({ id: updated.id, notes: updated.notes });
				} else {
					if (!row.stoppedAt) {
						throw new Error('A stopped session requires an end time');
					}
					const updated = await updateSession({
						sessionId: mutation.original.id,
						activityId: row.activityId,
						startedAt: row.startedAt.toISOString(),
						stoppedAt: row.stoppedAt.toISOString(),
						notes: row.notes ?? undefined
					});
					await collection.utils.writeUpsert({ ...updated, isActive: false });
				}
			}
		},
		onDelete: async ({ transaction, collection }) => {
			for (const mutation of transaction.mutations) {
				await deleteSession({ sessionId: mutation.original.id });
				await collection.utils.writeDelete(mutation.original.id);
			}
		}
	})
);

activitiesCollection.createIndex((row) => row.id, { indexType: BasicIndex });
activityCategoriesCollection.createIndex((row) => row.activityId, { indexType: BasicIndex });
activityCategoriesCollection.createIndex((row) => row.categoryId, { indexType: BasicIndex });
categoriesCollection.createIndex((row) => row.id, { indexType: BasicIndex });
goalHistoryCollection.createIndex((row) => row.activityId, { indexType: BasicIndex });
sessionsCollection.createIndex((row) => row.activityId, { indexType: BasicIndex });
sessionsCollection.createIndex((row) => row.isActive, { indexType: BasicIndex });

export async function refetchCatalog(): Promise<void> {
	await activitiesCollection.utils.refetch({ throwOnError: true });
}

export async function refetchSessions(): Promise<void> {
	await sessionsCollection.utils.refetch({ throwOnError: true });
}

let nextTempId = -1;
export function tempId(): number {
	return nextTempId--;
}
