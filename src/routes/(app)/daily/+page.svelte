<script lang="ts">
	import { groupCategoriesByActivity } from '#lib/db/catalog.js';
	import {
		activitiesCollection,
		activityCategoriesCollection,
		categoriesCollection,
		sessionsCollection
	} from '#lib/db/collections.js';
	import { and, eq, gte, isNull, lt, not, useLiveQuery } from '@tanstack/svelte-db';
	import { AddSessionDrawer, SessionCard } from '#lib/components/daily/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import { formatPeriodLabel, getDayRange } from '#lib/stats/period.js';
	import { getLocalTimeZone, today } from '@internationalized/date';
	import { CalendarIcon, ChevronLeft, ChevronRight, Plus } from '@lucide/svelte';
	import { formatDuration } from '#lib/time/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedDateValue = $state(today(getLocalTimeZone()));
	let calendarOpen = $state(false);
	let addSessionOpen = $state(false);

	const dayRange = $derived(getDayRange(selectedDateValue));

	const sessionsLiveQuery = useLiveQuery(
		(q) =>
			data.user
				? q
						.from({ session: sessionsCollection })
						.join(
							{ activity: activitiesCollection },
							({ session, activity }) => eq(session.activityId, activity.id),
							'inner'
						)
						.where(({ session }) =>
							and(
								gte(session.startedAt, dayRange.start),
								lt(session.startedAt, dayRange.end),
								not(isNull(session.stoppedAt))
							)
						)
						.orderBy(({ session }) => session.startedAt, 'asc')
						.select(({ session, activity }) => ({
							id: session.id,
							activityId: session.activityId,
							startedAt: session.startedAt,
							stoppedAt: session.stoppedAt,
							duration: session.duration,
							notes: session.notes,
							activity: { id: activity.id, name: activity.name, icon: activity.icon }
						}))
				: undefined,
		[() => dayRange.start, () => dayRange.end, () => data.user]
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

	const sessionsLoading = $derived(sessionsLiveQuery.isLoading);

	const sessions = $derived.by(() =>
		(sessionsLiveQuery.data ?? []).map((session) => ({
			...session,
			categories: categoriesByActivity.get(session.activityId) ?? []
		}))
	);

	function goToPreviousDay() {
		selectedDateValue = selectedDateValue.subtract({ days: 1 });
	}

	function goToNextDay() {
		const tomorrow = selectedDateValue.add({ days: 1 });
		const todayDate = today(getLocalTimeZone());

		if (tomorrow.compare(todayDate) <= 0) {
			selectedDateValue = tomorrow;
		}
	}

	function canGoToNextDay() {
		const tomorrow = selectedDateValue.add({ days: 1 });
		const todayDate = today(getLocalTimeZone());
		return tomorrow.compare(todayDate) <= 0;
	}

	function handleDateSelect() {
		calendarOpen = false;
	}

	function getTotalDuration(sessions: { duration: number | null }[]) {
		return sessions.reduce((total, session) => total + (session.duration || 0), 0);
	}
</script>

<svelte:head>
	<title>Ordo - Daily</title>
</svelte:head>

<svelte:boundary>
	{#snippet pending()}
		<div class="flex h-full items-center justify-center">
			<p class="text-muted-foreground">Loading sessions...</p>
		</div>
	{/snippet}

	{#snippet failed()}
		<div class="flex h-full items-center justify-center">
			<p class="text-destructive">Failed to load sessions. Please try again.</p>
		</div>
	{/snippet}

	<div
		class={[
			'relative grid h-full w-full',
			sessions.length > 0 ? 'grid-rows-[auto_1fr_auto]' : 'grid-rows-[1fr_auto]'
		]}
	>
		{#if sessions.length > 0}
			<div class="p-4 pb-0">
				<div class="rounded-lg bg-muted/50 p-4">
					<div class="text-center">
						<p class="text-sm text-muted-foreground">Total time tracked</p>
						<p class="text-2xl font-bold">{formatDuration(getTotalDuration(sessions))}</p>
						<p class="text-sm text-muted-foreground">
							{sessions.length} session{sessions.length === 1 ? '' : 's'}
						</p>
					</div>
				</div>
			</div>
		{/if}

		<div class="overflow-hidden">
			<ScrollArea class="h-full">
				<div class="p-4">
					<div class="space-y-4">
						{#if sessionsLoading}
							<div class="py-8 text-center">
								<p class="text-muted-foreground">Loading sessions...</p>
							</div>
						{:else if sessions.length === 0}
							<div class="py-8 text-center">
								<p class="text-muted-foreground">No sessions recorded for this day.</p>
								<p class="mt-2 text-sm text-muted-foreground">
									Tap the + button to log a past activity
								</p>
							</div>
						{:else}
							{#each sessions as session (session.id)}
								<SessionCard {session} />
							{/each}
						{/if}
					</div>
				</div>
			</ScrollArea>
		</div>

		<div class="border-t px-4 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
			<div class="flex items-center justify-between">
				<Button variant="outline" size="icon" aria-label="Previous day" onclick={goToPreviousDay}>
					<ChevronLeft class="size-4" />
				</Button>

				<Dialog.Root bind:open={calendarOpen}>
					<Dialog.Trigger
						class="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
					>
						<CalendarIcon class="size-4" />
						<span class="font-medium">{formatPeriodLabel(selectedDateValue, 'day')}</span>
					</Dialog.Trigger>
					<Dialog.Content class="w-auto max-w-fit">
						<Dialog.Header>
							<Dialog.Title>Select Date</Dialog.Title>
						</Dialog.Header>
						<Calendar
							type="single"
							bind:value={selectedDateValue}
							initialFocus
							maxValue={today(getLocalTimeZone())}
							class="rounded-md border"
							onValueChange={handleDateSelect}
						/>
					</Dialog.Content>
				</Dialog.Root>

				<Button
					variant="outline"
					size="icon"
					aria-label="Next day"
					onclick={goToNextDay}
					disabled={!canGoToNextDay()}
				>
					<ChevronRight class="size-4" />
				</Button>
			</div>
		</div>

		<div
			class="pointer-events-none absolute inset-e-6 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-50"
		>
			<div class="pointer-events-auto">
				<Button
					size="lg"
					class="h-14 w-14 rounded-2xl shadow-lg"
					onclick={() => (addSessionOpen = true)}
					aria-label="Add session"
				>
					<Plus class="h-6 w-6" />
				</Button>
			</div>
		</div>
	</div>
</svelte:boundary>

{#if data.user}
	<AddSessionDrawer bind:open={addSessionOpen} selectedDate={selectedDateValue} />
{/if}
