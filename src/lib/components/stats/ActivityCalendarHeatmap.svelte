<script lang="ts">
	import * as Chart from '#lib/components/ui/chart/index.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import { parseDateKey, todayDateKey, toDateKey } from '#lib/goals/index.js';
	import {
		buildCalendarMonths,
		calendarActiveDays,
		calendarMaxDuration,
		calendarMinPositiveDuration,
		createCalendarColorScale,
		formatCalendarCellTooltip,
		formatCalendarSummaryDate,
		getCalendarVisibleStart,
		toCalendarChartPoints
	} from '#lib/stats/calendar.js';
	import { formatDuration } from '#lib/time/index.js';
	import { getActivityStatistics } from '../../../routes/(app)/stats/stats.remote';
	import ActivityGoalSummary from './ActivityGoalSummary.svelte';

	interface Props {
		open: boolean;
		activityId: number | null;
	}

	let { open, activityId }: Props = $props();

	const chartConfig = {
		duration: { label: 'Time', color: 'var(--chart-1)' }
	} satisfies Chart.ChartConfig;

	const calendarCellSize = 14;
	const calendarCellGap = 3;
	const calendarActiveColorRange = [
		'color-mix(in oklab, var(--color-duration) 22%, var(--background))',
		'color-mix(in oklab, var(--color-duration) 38%, var(--background))',
		'color-mix(in oklab, var(--color-duration) 54%, var(--background))',
		'color-mix(in oklab, var(--color-duration) 72%, var(--background))',
		'color-mix(in oklab, var(--color-duration) 92%, var(--background))'
	];
	const calendarInactiveFill = 'color-mix(in oklab, var(--muted) 86%, var(--background))';
	const calendarInactiveBorder = 'color-mix(in oklab, var(--border) 68%, transparent)';
	const weekdayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

	let todayStart = $derived.by(() => {
		// Reading `open` intentionally refreshes the reference date each time the drawer opens.
		void open;
		return parseDateKey(todayDateKey());
	});
	const calendarYearStart = $derived(new Date(todayStart.getFullYear(), 0, 1));
	const calendarYearStartKey = $derived(toDateKey(calendarYearStart));
	const calendarYearTodayKey = $derived(toDateKey(todayStart));

	const calendarStatisticsQuery = $derived.by(() => {
		if (!open || activityId == null) return null;

		return getActivityStatistics({
			activityId,
			startDate: calendarYearStartKey,
			endDate: calendarYearTodayKey,
			granularity: 'daily'
		});
	});

	const calendarChartData = $derived(
		toCalendarChartPoints(calendarStatisticsQuery?.current?.chartData ?? [])
	);
	const calendarMax = $derived(calendarMaxDuration(calendarChartData));
	const calendarMinPositive = $derived(calendarMinPositiveDuration(calendarChartData));
	const calendarActive = $derived(calendarActiveDays(calendarChartData));
	const calendarColorScale = $derived(
		createCalendarColorScale(calendarMax, calendarMinPositive, calendarActiveColorRange)
	);

	const calendarGoalHits = $derived(
		(calendarStatisticsQuery?.current?.goalSummary?.dailyGoalHits ?? {}) as Record<string, boolean>
	);
	const calendarGoalSummary = $derived(calendarStatisticsQuery?.current?.goalSummary ?? null);
	const calendarSummary = $derived(calendarStatisticsQuery?.current ?? null);
	const calendarRecordCount = $derived(calendarSummary?.totalSessions ?? 0);
	const calendarTrackedDuration = $derived(calendarSummary?.totalDuration ?? 0);

	const calendarVisibleStart = $derived(
		getCalendarVisibleStart(calendarChartData, calendarGoalHits, calendarYearStart)
	);
	const calendarRangeLabel = $derived(
		calendarVisibleStart ? `From ${formatCalendarSummaryDate(calendarVisibleStart)}` : ''
	);
	const calendarMonthSections = $derived(
		buildCalendarMonths({
			points: calendarChartData,
			goalHits: calendarGoalHits,
			visibleStart: calendarVisibleStart,
			yearStart: calendarYearStart,
			today: todayStart
		})
	);
	const hasCalendarData = $derived(
		calendarChartData.length > 0 || calendarMonthSections.length > 0
	);

	function getCalendarCellFill(duration: number): string {
		if (duration <= 0) return calendarInactiveFill;
		if (!calendarColorScale) return calendarActiveColorRange[calendarActiveColorRange.length - 1];

		return calendarColorScale(duration);
	}

	function getCalendarCellBorder(duration: number): string {
		return duration > 0
			? 'color-mix(in oklab, var(--color-duration) 42%, var(--background))'
			: calendarInactiveBorder;
	}
</script>

<div class="rounded-lg border bg-card p-4">
	{#if calendarStatisticsQuery?.loading}
		<div class="py-8 text-center">
			<p class="text-sm text-muted-foreground">Loading yearly activity...</p>
		</div>
	{:else if calendarStatisticsQuery?.error}
		<div class="py-8 text-center">
			<p class="text-sm text-destructive">Failed to load yearly activity.</p>
		</div>
	{:else if hasCalendarData}
		<div class="mb-4">
			<div>
				<p class="text-[11px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
					This Year
				</p>
				<div class="mt-1 flex items-baseline gap-2">
					<span class="text-4xl leading-none font-semibold">
						{calendarRecordCount}
					</span>
					<span class="text-sm text-muted-foreground">records</span>
				</div>
				<p class="mt-1 text-xs text-muted-foreground">
					{calendarRangeLabel}
				</p>
			</div>
		</div>
		<div class="flex items-start gap-3">
			<div class="grid shrink-0 gap-0.75 pt-6 text-[11px] text-muted-foreground">
				{#each weekdayLabels as label, index (`${label}-${index}`)}
					<div class="flex items-center justify-end" style={`height: ${calendarCellSize}px;`}>
						{label}
					</div>
				{/each}
			</div>
			<ScrollArea orientation="horizontal" class="w-full min-w-0 pb-4" dir="rtl">
				<Chart.Container config={chartConfig} class="aspect-auto h-auto min-w-max shrink-0">
					<div class="flex min-w-max items-start gap-3 [direction:ltr]">
						{#each calendarMonthSections as month (month.key)}
							<div class="space-y-2">
								<p class="ps-0.5 text-[11px] font-medium text-muted-foreground/80">
									{month.label}
								</p>
								<div
									class="grid"
									style={`grid-template-rows: repeat(7, ${calendarCellSize}px); grid-template-columns: repeat(${month.weekCount}, ${calendarCellSize}px); gap: ${calendarCellGap}px;`}
								>
									{#each month.cells as cell (cell.key)}
										{@const tooltip = formatCalendarCellTooltip(
											cell.date,
											cell.duration,
											cell.goalHit
										)}
										<div
											class="relative rounded-sm border"
											style={`grid-column: ${cell.column}; grid-row: ${cell.row}; width: ${calendarCellSize}px; height: ${calendarCellSize}px; background-color: ${getCalendarCellFill(cell.duration)}; border-color: ${getCalendarCellBorder(cell.duration)}; opacity: ${cell.duration > 0 ? 1 : 0.72};`}
											title={tooltip}
											aria-label={tooltip}
										>
											{#if cell.goalHit !== null}
												<span
													class="pointer-events-none absolute -inset-e-0.5 -top-0.5 block h-1.5 w-1.5 rounded-full ring-1 ring-background {cell.goalHit
														? 'bg-primary'
														: 'bg-destructive'}"
													aria-hidden="true"
												></span>
											{/if}
										</div>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				</Chart.Container>
			</ScrollArea>
		</div>
		<div class="mt-4 grid gap-1 text-xs text-muted-foreground sm:grid-cols-3 sm:gap-3">
			<span>{calendarActive} active days</span>
			<span>{formatDuration(calendarTrackedDuration)} tracked</span>
			<span>{formatDuration(calendarMax)} peak day</span>
		</div>
		{#if Object.keys(calendarGoalHits).length > 0}
			<div class="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
				<span class="inline-flex items-center gap-1.5">
					<span class="h-1.5 w-1.5 rounded-full bg-primary"></span>
					Goal hit
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="h-1.5 w-1.5 rounded-full bg-destructive"></span>
					Goal miss
				</span>
			</div>
		{/if}
	{:else}
		<div class="py-8 text-center">
			<p class="text-sm text-muted-foreground">
				No tracked time for {todayStart.getFullYear()} yet.
			</p>
		</div>
	{/if}
</div>

{#if calendarGoalSummary}
	<ActivityGoalSummary summary={calendarGoalSummary} />
{/if}
