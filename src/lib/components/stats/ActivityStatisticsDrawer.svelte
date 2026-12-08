<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Chart from '#lib/components/ui/chart/index.js';
	import * as Drawer from '#lib/components/ui/drawer/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import {
		addDays,
		formatDateKey,
		monthBounds,
		parseDateKey,
		todayDateKey,
		toDateKey,
		weekBounds
	} from '#lib/goals/index.js';
	import { formatDuration } from '#lib/time/index.js';
	import { Calendar, ChartBar, ChevronDown, Timer } from '@lucide/svelte';
	import { scaleBand } from 'd3-scale';
	import { BarChart } from 'layerchart';
	import { cubicInOut } from 'svelte/easing';
	import { getActivityStatistics } from '../../../routes/(app)/stats/stats.remote';
	import ActivityCalendarHeatmap from './ActivityCalendarHeatmap.svelte';

	interface ActivityInfo {
		id: number;
		name: string;
		icon: string;
	}

	interface Props {
		open: boolean;
		activity: ActivityInfo | null;
		onOpenChange?: (open: boolean) => void;
	}

	let { open = $bindable(), activity, onOpenChange }: Props = $props();

	type PeriodType = 'year' | 'month' | 'week' | 'last7' | 'all';
	type GranularityType = 'daily' | 'weekly' | 'monthly';

	const periodOptions: { value: PeriodType; label: string }[] = [
		{ value: 'year', label: 'This Year' },
		{ value: 'month', label: 'This Month' },
		{ value: 'week', label: 'This Week' },
		{ value: 'last7', label: 'Last 7 Days' },
		{ value: 'all', label: 'All Time' }
	];

	const granularityOptions: Record<PeriodType, { value: GranularityType; label: string }[]> = {
		year: [
			{ value: 'daily', label: 'Daily' },
			{ value: 'weekly', label: 'Weekly' },
			{ value: 'monthly', label: 'Monthly' }
		],
		month: [
			{ value: 'daily', label: 'Daily' },
			{ value: 'weekly', label: 'Weekly' }
		],
		week: [{ value: 'daily', label: 'Daily' }],
		last7: [{ value: 'daily', label: 'Daily' }],
		all: [
			{ value: 'daily', label: 'Daily' },
			{ value: 'weekly', label: 'Weekly' },
			{ value: 'monthly', label: 'Monthly' }
		]
	};

	const defaultGranularity: Record<PeriodType, GranularityType> = {
		year: 'monthly',
		month: 'weekly',
		week: 'daily',
		last7: 'daily',
		all: 'monthly'
	};

	let selectedPeriod = $state<PeriodType>('year');
	let selectedGranularity = $state<GranularityType>('monthly');

	const chartConfig = {
		duration: { label: 'Time', color: 'var(--chart-1)' }
	} satisfies Chart.ChartConfig;

	let todayStart = $derived.by(() => {
		// Reading `open` intentionally refreshes the reference date each time the drawer opens.
		void open;
		return parseDateKey(todayDateKey());
	});

	let effectiveGranularity = $derived.by(() => {
		const availableGranularities = granularityOptions[selectedPeriod];
		const isValid = availableGranularities.some((g) => g.value === selectedGranularity);
		return isValid ? selectedGranularity : defaultGranularity[selectedPeriod];
	});

	function getDateRange(period: PeriodType): { startDate?: string; endDate?: string } {
		const today = toDateKey(todayStart);

		switch (period) {
			case 'year':
				return {
					startDate: formatDateKey(todayStart.getFullYear(), 1, 1),
					endDate: today
				};
			case 'month':
				return { startDate: monthBounds(today).start, endDate: today };
			case 'week':
				return { startDate: weekBounds(today).start, endDate: today };
			case 'last7':
				return { startDate: addDays(today, -6), endDate: today };
			case 'all':
			default:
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

	let statisticsQuery = $derived.by(() => {
		if (!open || !activity) return null;

		const { startDate, endDate } = getDateRange(selectedPeriod);
		return getActivityStatistics({
			activityId: activity.id,
			startDate,
			endDate,
			granularity: effectiveGranularity
		});
	});

	let currentPeriodLabel = $derived(
		periodOptions.find((p) => p.value === selectedPeriod)?.label || 'This Year'
	);

	let currentGranularityLabel = $derived(
		granularityOptions[selectedPeriod].find((g) => g.value === effectiveGranularity)?.label ||
			'Daily'
	);

	function handlePeriodChange(period: PeriodType) {
		selectedPeriod = period;
		selectedGranularity = defaultGranularity[period];
	}
</script>

<Drawer.Root {open} {onOpenChange}>
	<Drawer.Content class="flex h-[80vh] flex-col">
		<div class="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col overflow-hidden">
			<Drawer.Header class="pb-2">
				<Drawer.Title class="text-center">
					<div class="mb-1 flex items-center justify-center gap-2">
						<span class="text-xl">{activity?.icon}</span>
						<span class="font-semibold">{activity?.name}</span>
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
					<DropdownMenu.Trigger>
						<Button variant="outline" size="sm" class="gap-1">
							<Calendar class="h-3.5 w-3.5" />
							{currentPeriodLabel}
							<ChevronDown class="h-3.5 w-3.5" />
						</Button>
					</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						{#each periodOptions as option (option.value)}
							<DropdownMenu.Item
								onclick={() => handlePeriodChange(option.value)}
								class={selectedPeriod === option.value ? 'bg-accent' : ''}
							>
								{option.label}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>

				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						<Button variant="outline" size="sm" class="gap-1">
							{currentGranularityLabel}
							<ChevronDown class="h-3.5 w-3.5" />
						</Button>
					</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						{#each granularityOptions[selectedPeriod] as option (option.value)}
							<DropdownMenu.Item
								onclick={() => (selectedGranularity = option.value)}
								class={effectiveGranularity === option.value ? 'bg-accent' : ''}
							>
								{option.label}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>

			<ScrollArea class="min-h-0 flex-1">
				<div class="space-y-4 px-4 pb-8">
					{#if statisticsQuery}
						{#if statisticsQuery.loading}
							<div class="py-8 text-center">
								<p class="text-muted-foreground">Loading statistics...</p>
							</div>
						{:else if statisticsQuery.error}
							<div class="py-8 text-center">
								<p class="text-destructive">Failed to load statistics</p>
							</div>
						{:else}
							{@const statistics = statisticsQuery.current}
							{#if statistics}
								{@const chartData = statistics.chartData}

								<ActivityCalendarHeatmap {open} activityId={activity?.id ?? null} />

								{#if statistics.totalSessions === 0 && chartData.length === 0}
									<div class="py-4 text-center">
										<p class="text-muted-foreground">No data recorded for this period.</p>
									</div>
								{/if}

								{#if chartData.length > 0}
									{@const minWidth = Math.max(320, chartData.length * 28)}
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
					{:else}
						<div class="py-8 text-center">
							<p class="text-muted-foreground">Select an activity to view statistics.</p>
						</div>
					{/if}
				</div>
			</ScrollArea>
		</div>
	</Drawer.Content>
</Drawer.Root>
