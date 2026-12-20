<script lang="ts">
	import { getActivityStatistics } from '#lib/api/stats.remote.js';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.js';
	import * as Chart from '#lib/components/ui/chart/index.js';
	import * as Drawer from '#lib/components/ui/drawer/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import {
		addDays,
		formatDateKey,
		monthBounds,
		todayDateKey,
		weekBounds
	} from '#lib/goals/index.js';
	import { formatDuration } from '#lib/time/index.js';
	import { ArrowRight, Calendar, ChartBar, ChevronDown, Timer } from '@lucide/svelte';
	import { scaleBand } from 'd3-scale';
	import { BarChart } from 'layerchart';
	import { cubicInOut } from 'svelte/easing';
	import { getActivityDrawers, type DrawerActivity } from './activity-drawers.js';
	import ActivityCalendarHeatmap from './ActivityCalendarHeatmap.svelte';

	interface Props {
		open: boolean;
		activity: DrawerActivity;
	}

	let { open = $bindable(), activity }: Props = $props();
	const { openSessions } = getActivityDrawers();

	type PeriodType = 'year' | 'month' | 'week' | 'last7' | 'all';
	type GranularityType = 'daily' | 'weekly' | 'monthly';

	const periodOptions: { value: PeriodType; label: string }[] = [
		{ value: 'year', label: 'This Year' },
		{ value: 'month', label: 'This Month' },
		{ value: 'week', label: 'This Week' },
		{ value: 'last7', label: 'Last 7 Days' },
		{ value: 'all', label: 'All Time' }
	];

	const granularityLabels = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
	const granularityOptions: Record<PeriodType, GranularityType[]> = {
		year: ['daily', 'weekly', 'monthly'],
		month: ['daily', 'weekly'],
		week: ['daily'],
		last7: ['daily'],
		all: ['daily', 'weekly', 'monthly']
	};

	const defaultGranularity: Record<PeriodType, GranularityType> = {
		year: 'monthly',
		month: 'weekly',
		week: 'daily',
		last7: 'daily',
		all: 'monthly'
	};

	const filterButton = buttonVariants({ variant: 'outline', size: 'sm' });
	let period = $state<PeriodType>('year');
	let granularity = $derived(defaultGranularity[period]);

	const chartConfig = {
		duration: { label: 'Time', color: 'var(--chart-1)' }
	} satisfies Chart.ChartConfig;

	function getDateRange(period: PeriodType): { startDate?: string; endDate?: string } {
		const now = new Date();
		const today = todayDateKey(now);

		switch (period) {
			case 'year':
				return {
					startDate: formatDateKey(now.getFullYear(), 1, 1),
					endDate: today
				};
			case 'month':
				return { startDate: monthBounds(today).start, endDate: today };
			case 'week':
				return { startDate: weekBounds(today).start, endDate: today };
			case 'last7':
				return { startDate: addDays(today, -6), endDate: today };
			case 'all':
				return {};
		}
	}

	function formatDateTime(date: Date | string | null | undefined): string {
		if (!date) return '-';
		const d = typeof date === 'string' ? new Date(date) : date;
		return d.toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	const statisticsQuery = $derived.by(() => {
		if (!open) return null;

		const { startDate, endDate } = getDateRange(period);
		return getActivityStatistics({
			activityId: activity.id,
			startDate,
			endDate,
			granularity
		});
	});

	const currentPeriodLabel = $derived(
		periodOptions.find((option) => option.value === period)?.label
	);
</script>

<Drawer.Root bind:open>
	<Drawer.Content class="drawer-expanded">
		<div class="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col overflow-hidden">
			<Drawer.Header class="pb-2">
				<Drawer.Title class="text-center">
					<div class="mb-1 flex items-center justify-center gap-2">
						<span class="text-xl">{activity.icon}</span>
						<span class="font-semibold">{activity.name}</span>
					</div>
					<div
						class="flex items-center justify-center gap-2 text-sm font-normal text-muted-foreground"
					>
						<ChartBar class="h-4 w-4" />
						<span>Activity Statistics</span>
					</div>
				</Drawer.Title>
			</Drawer.Header>

			<div class="flex items-center justify-center gap-2 px-4 pb-3">
				<DropdownMenu.Root>
					<DropdownMenu.Trigger class={filterButton}>
						<Calendar class="size-3.5" />
						{currentPeriodLabel}
						<ChevronDown class="size-3.5" />
					</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						{#each periodOptions as option (option.value)}
							<DropdownMenu.Item
								onSelect={() => (period = option.value)}
								class={period === option.value ? 'bg-accent' : ''}
							>
								{option.label}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>

				<DropdownMenu.Root>
					<DropdownMenu.Trigger class={filterButton}>
						{granularityLabels[granularity]}
						<ChevronDown class="size-3.5" />
					</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						{#each granularityOptions[period] as option (option)}
							<DropdownMenu.Item
								onSelect={() => (granularity = option)}
								class={granularity === option ? 'bg-accent' : ''}
							>
								{granularityLabels[option]}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>

			<ScrollArea class="min-h-0 flex-1">
				<div class="space-y-4 px-4 pb-8">
					{#if statisticsQuery}
						{#if statisticsQuery.loading && !statisticsQuery.current}
							<div class="py-8 text-center">
								<p class="text-muted-foreground">Loading statistics...</p>
							</div>
						{:else if statisticsQuery.error}
							<div class="py-8 text-center">
								<p class="text-destructive">Failed to load statistics</p>
							</div>
						{:else}
							{const statistics = $derived(statisticsQuery.current)}
							{#if statistics}
								{const chartData = $derived(statistics.chartData)}

								<ActivityCalendarHeatmap {open} activityId={activity.id} />

								{#if statistics.totalSessions === 0 && chartData.length === 0}
									<div class="py-4 text-center">
										<p class="text-muted-foreground">No data recorded for this period.</p>
									</div>
								{/if}

								{#if chartData.length > 0}
									{const minWidth = $derived(Math.max(320, chartData.length * 28))}
									<div class="rounded-lg border bg-card p-4">
										<h3 class="mb-3 text-sm font-medium text-muted-foreground">
											Time Distribution
										</h3>
										<ScrollArea orientation="horizontal" class="w-full min-w-0 pb-4">
											<Chart.Container
												config={chartConfig}
												class="h-45 w-full"
												style={`min-width: ${minWidth}px;`}
											>
												<BarChart
													data={chartData}
													xScale={scaleBand().padding(0.3)}
													x="label"
													axis="x"
													series={[
														{ key: 'duration', label: 'Time', color: chartConfig.duration.color }
													]}
													props={{
														bars: {
															stroke: 'none',
															rounded: 'all',
															radius: 4,
															initialHeight: 0,
															motion: {
																x: { type: 'tween', duration: 400, easing: cubicInOut },
																width: { type: 'tween', duration: 400, easing: cubicInOut },
																height: { type: 'tween', duration: 400, easing: cubicInOut },
																y: { type: 'tween', duration: 400, easing: cubicInOut }
															}
														},
														highlight: { area: { fill: 'none' } },
														xAxis: {
															format: (d: string) => d,
															tickOcclusion: { padding: 4, priority: 'start-end' }
														},
														yAxis: { format: (value: number) => formatDuration(value) }
													}}
												>
													{#snippet tooltip()}
														<Chart.Tooltip>
															{#snippet formatter({ value, name })}
																<div
																	class="flex w-full items-center justify-between gap-2 leading-none"
																>
																	<span class="text-muted-foreground">{name}</span>
																	<span class="font-mono font-medium text-foreground tabular-nums">
																		{formatDuration(Number(value))}
																	</span>
																</div>
															{/snippet}
														</Chart.Tooltip>
													{/snippet}
												</BarChart>
											</Chart.Container>
										</ScrollArea>
									</div>
								{/if}

								{#if statistics.totalSessions > 0}
									<div class="rounded-lg border bg-card p-4">
										<h3 class="mb-3 text-sm font-medium text-muted-foreground">Record Length</h3>
										<div class="grid grid-cols-3 gap-3">
											<div class="rounded-lg bg-muted/50 p-3 text-center">
												<p class="text-lg font-semibold">
													{formatDuration(statistics.shortestSession)}
												</p>
												<p class="text-xs text-muted-foreground">Shortest</p>
											</div>
											<div class="rounded-lg bg-muted/50 p-3 text-center">
												<p class="text-lg font-semibold">
													{formatDuration(statistics.averageSession)}
												</p>
												<p class="text-xs text-muted-foreground">Average</p>
											</div>
											<div class="rounded-lg bg-muted/50 p-3 text-center">
												<p class="text-lg font-semibold">
													{formatDuration(statistics.longestSession)}
												</p>
												<p class="text-xs text-muted-foreground">Longest</p>
											</div>
										</div>
									</div>

									<div class="rounded-lg border bg-card p-4">
										<h3 class="mb-3 text-sm font-medium text-muted-foreground">Record Time</h3>
										<div class="grid grid-cols-2 gap-3">
											<div class="flex items-center gap-3">
												<div
													class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10"
												>
													<Timer class="h-4 w-4 text-primary" />
												</div>
												<div>
													<p class="text-sm font-medium">
														{formatDateTime(statistics.firstSession)}
													</p>
													<p class="text-xs text-muted-foreground">First Record</p>
												</div>
											</div>
											<div class="flex items-center gap-3">
												<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
													<Timer class="h-4 w-4 text-muted-foreground" />
												</div>
												<div>
													<p class="text-sm font-medium">
														{formatDateTime(statistics.lastSession)}
													</p>
													<p class="text-xs text-muted-foreground">Last Record</p>
												</div>
											</div>
										</div>
									</div>
								{/if}
							{/if}
						{/if}
					{/if}
				</div>
			</ScrollArea>

			<Drawer.Footer class="shrink-0 border-t py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
				<Button variant="ghost" aria-haspopup="dialog" onclick={() => openSessions(activity)}>
					View all sessions
					<ArrowRight aria-hidden="true" class="rtl:rotate-180" />
				</Button>
			</Drawer.Footer>
		</div>
	</Drawer.Content>
</Drawer.Root>
