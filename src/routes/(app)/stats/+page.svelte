<script lang="ts">
	import { resolve } from '$app/paths';
	import {
		activitiesCollection,
		activityCategoriesCollection,
		categoriesCollection,
		sessionsCollection
	} from '#lib/db/collections.js';
	import { groupCategoriesByActivity } from '#lib/db/catalog.js';
	import {
		computeActivityStats,
		computeCategoryStats,
		computeOverviewStats
	} from '#lib/db/stats.js';
	import { endOfDateKey, startOfDateKey } from '#lib/goals/index.js';
	import { and, gte, lt, useLiveQuery } from '@tanstack/svelte-db';
	import { getActivityDrawers } from '#lib/components/stats/activity-drawers.js';
	import {
		ActivityStatsCard,
		CategoryStatsCard,
		OverviewPieChart,
		OverviewStatsCard,
		PeriodSelector
	} from '#lib/components/stats/index.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import {
		formatPeriodLabel,
		getPeriodEnd,
		getPeriodStart,
		toDateKey,
		type StatsPeriod
	} from '#lib/stats/period.js';
	import { CalendarDate, getLocalTimeZone, today } from '@internationalized/date';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedPeriod = $state<StatsPeriod>('day');
	let selectedDate = $state(today(getLocalTimeZone()));

	const { openStatistics } = getActivityDrawers();

	const periodLabel = $derived(formatPeriodLabel(selectedDate, selectedPeriod));

	const statsParams = $derived.by(() => {
		if (!data.user) return null;
		const startDate = getPeriodStart(selectedDate, selectedPeriod);
		const endDate = getPeriodEnd(selectedDate, selectedPeriod);
		return {
			startDate: toDateKey(startDate),
			endDate: toDateKey(endDate)
		};
	});

	const periodRange = $derived.by(() => {
		if (!statsParams) return null;
		return {
			start: startOfDateKey(statsParams.startDate),
			end: endOfDateKey(statsParams.endDate)
		};
	});

	const sessionsLiveQuery = useLiveQuery(
		(q) =>
			data.user && periodRange
				? q
						.from({ session: sessionsCollection })
						.where(({ session }) =>
							and(gte(session.startedAt, periodRange.start), lt(session.startedAt, periodRange.end))
						)
				: undefined,
		[() => periodRange?.start, () => periodRange?.end, () => data.user]
	);
	const activitiesLiveQuery = useLiveQuery((q) =>
		data.user ? q.from({ activity: activitiesCollection }) : undefined
	);
	const categoriesLiveQuery = useLiveQuery((q) =>
		data.user ? q.from({ category: categoriesCollection }) : undefined
	);
	const linksLiveQuery = useLiveQuery((q) =>
		data.user ? q.from({ link: activityCategoriesCollection }) : undefined
	);

	const categoriesByActivity = $derived.by(() => {
		const categoriesById = new Map(
			(categoriesLiveQuery.data ?? []).map((category) => [category.id, category])
		);
		return groupCategoriesByActivity(linksLiveQuery.data ?? [], categoriesById);
	});
	const activitiesById = $derived(
		new Map((activitiesLiveQuery.data ?? []).map((activity) => [activity.id, activity]))
	);

	const periodSessions = $derived(sessionsLiveQuery.data ?? []);
	const categoryStats = $derived.by(() =>
		computeCategoryStats(periodSessions, categoriesByActivity)
	);
	const activityStats = $derived.by(() =>
		computeActivityStats(periodSessions, activitiesById, categoriesByActivity)
	);
	const overviewStats = $derived.by(() =>
		data.user ? computeOverviewStats(periodSessions, categoriesByActivity) : null
	);

	const statsLoading = $derived(
		!data.user ||
			sessionsLiveQuery.isLoading ||
			activitiesLiveQuery.isLoading ||
			categoriesLiveQuery.isLoading ||
			linksLiveQuery.isLoading
	);

	const statsError = $derived(
		sessionsLiveQuery.isLoadingError ||
			activitiesLiveQuery.isLoadingError ||
			categoriesLiveQuery.isLoadingError ||
			linksLiveQuery.isLoadingError
			? { message: 'Failed to load statistics.' }
			: null
	);

	function handlePeriodChange(period: StatsPeriod): void {
		selectedPeriod = period;
	}

	function handleDateChange(date: CalendarDate): void {
		selectedDate = date;
	}
</script>

<svelte:head>
	<title>Ordo - Statistics</title>
</svelte:head>

<div class="grid h-full grid-rows-[1fr_auto]">
	<div class="overflow-hidden">
		<ScrollArea class="h-full">
			<div class="p-4">
				{#if statsLoading}
					<div class="py-8 text-center">
						<p class="text-muted-foreground">Loading statistics...</p>
					</div>
				{:else if statsError}
					<div class="py-8 text-center">
						<p class="text-destructive">{statsError.message || 'Failed to load statistics.'}</p>
					</div>
				{:else if !overviewStats || overviewStats.totalSessions === 0}
					<div class="py-8 text-center">
						<p class="text-muted-foreground">No data recorded for this period.</p>
						<p class="mt-2 text-sm text-muted-foreground">
							<a href={resolve('/(app)')} class="text-primary underline-offset-4 hover:underline">
								Start tracking activities
							</a> to see statistics here!
						</p>
					</div>
				{:else}
					<div class="space-y-6">
						<OverviewStatsCard stats={overviewStats} period={periodLabel} />

						<div class="grid gap-6 lg:grid-cols-2">
							<OverviewPieChart
								categories={categoryStats}
								totalDuration={overviewStats.totalDuration}
								totalSessions={overviewStats.totalSessions}
								period={periodLabel}
							/>
							<CategoryStatsCard
								categories={categoryStats}
								totalDuration={overviewStats.totalDuration}
							/>
						</div>

						<ActivityStatsCard activities={activityStats} onActivityClick={openStatistics} />
					</div>
				{/if}
			</div>
		</ScrollArea>
	</div>

	<div class="border-t px-4 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
		<div>
			<PeriodSelector
				{selectedPeriod}
				onPeriodChange={handlePeriodChange}
				{selectedDate}
				onDateChange={handleDateChange}
			/>
		</div>
	</div>
</div>
