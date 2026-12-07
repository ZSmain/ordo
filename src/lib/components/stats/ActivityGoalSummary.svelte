<script lang="ts">
	import type { GoalValues, PeriodGoalSummary } from '#lib/goals/index.js';
	import { formatDuration } from '#lib/time/index.js';

	interface GoalSummaryData {
		activeGoal: GoalValues | null;
		week: PeriodGoalSummary;
		month: PeriodGoalSummary;
	}

	interface Props {
		summary: GoalSummaryData;
	}

	let { summary }: Props = $props();

	let visible = $derived(
		summary.activeGoal !== null ||
			summary.week.dailyGoalDays > 0 ||
			summary.month.dailyGoalDays > 0 ||
			summary.week.goalMinutes != null ||
			summary.month.goalMinutes != null
	);

	function goalProgressLabel(
		durationSeconds: number,
		goalMinutes: number | null | undefined
	): string {
		const tracked = formatDuration(durationSeconds);
		if (goalMinutes == null || goalMinutes <= 0) return tracked;
		return `${tracked} / ${formatDuration(goalMinutes * 60)}`;
	}
</script>

{#snippet goalCard(label: string, period: PeriodGoalSummary)}
	<div class="rounded-lg bg-muted/50 p-3">
		<div class="flex items-center justify-between gap-2">
			<p class="text-xs font-medium text-muted-foreground">{label}</p>
			{#if period.goalHit !== null}
				<span
					class="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase {period.goalHit
						? 'bg-primary/15 text-primary'
						: 'bg-destructive/15 text-destructive'}"
				>
					{period.goalHit ? 'Hit' : 'Miss'}
				</span>
			{/if}
		</div>
		<p class="mt-1 text-sm font-semibold tabular-nums">
			{goalProgressLabel(period.durationSeconds, period.goalMinutes)}
		</p>
		{#if period.dailyGoalDays > 0}
			<p class="mt-1 text-xs text-muted-foreground">
				{period.dailyHits}/{period.dailyGoalDays} daily goals hit
			</p>
		{/if}
	</div>
{/snippet}

{#if visible}
	<div class="rounded-lg border bg-card p-4">
		<h3 class="mb-3 text-sm font-medium text-muted-foreground">Goals</h3>
		<div class="grid gap-3 sm:grid-cols-2">
			{@render goalCard('This week', summary.week)}
			{@render goalCard('This month', summary.month)}
		</div>
	</div>
{/if}
