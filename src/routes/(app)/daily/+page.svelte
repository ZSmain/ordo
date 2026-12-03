<script lang="ts">
	import { getSessionsForDate } from '#lib/api/daily.remote.js';
	import { AddSessionDrawer, SessionCard } from '#lib/components/daily/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import { CalendarDate, getLocalTimeZone, today } from '@internationalized/date';
	import { CalendarIcon, ChevronLeft, ChevronRight, Plus } from '@lucide/svelte';
	import { formatDuration } from '#lib/time/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedDateValue = $state(today(getLocalTimeZone()));
	let calendarOpen = $state(false);
	let addSessionOpen = $state(false);

	const sessionsQuery = $derived.by(() => {
		if (!data.user) return null;
		const dateStr = formatDateForAPI(selectedDateValue);
		return getSessionsForDate({ date: dateStr });
	});

	function dateValueToJSDate(dateValue: CalendarDate): Date {
		return new Date(dateValue.year, dateValue.month - 1, dateValue.day);
	}

	function formatDisplayDate(dateValue: CalendarDate) {
		const jsDate = dateValueToJSDate(dateValue);
		const todayDate = new Date();
		// Use milliseconds to avoid mutable Date methods
		const yesterday = new Date(todayDate.getTime() - 86400000);
		const tomorrow = new Date(todayDate.getTime() + 86400000);

		if (jsDate.toDateString() === todayDate.toDateString()) {
			return 'Today';
		} else if (jsDate.toDateString() === yesterday.toDateString()) {
			return 'Yesterday';
		} else if (jsDate.toDateString() === tomorrow.toDateString()) {
			return 'Tomorrow';
		} else {
			return jsDate.toLocaleDateString('en-US', {
				weekday: 'long',
				year: 'numeric',
				month: 'long',
				day: 'numeric'
			});
		}
	}

	function formatDateForAPI(dateValue: CalendarDate) {
		const year = dateValue.year;
		const month = String(dateValue.month).padStart(2, '0');
		const day = String(dateValue.day).padStart(2, '0');
		return `${year}-${month}-${day}`;
	}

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

	function handleSessionUpdated() {
		sessionsQuery?.refresh();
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

	{@const sessions = sessionsQuery?.current ?? []}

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
						{#if sessions.length === 0}
							<div class="py-8 text-center">
								<p class="text-muted-foreground">No sessions recorded for this day.</p>
								<p class="mt-2 text-sm text-muted-foreground">
									Tap the + button to log a past activity
								</p>
							</div>
						{:else}
							{#each sessions as session (session.id)}
								<SessionCard {session} onSessionUpdated={handleSessionUpdated} />
							{/each}
						{/if}
					</div>
				</div>
			</ScrollArea>
		</div>

		<div class="border-t px-4 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
			<div class="flex items-center justify-between">
				<Button variant="outline" size="icon" onclick={goToPreviousDay}>
					<ChevronLeft class="size-4" />
				</Button>

				<Dialog.Root bind:open={calendarOpen}>
					<Dialog.Trigger
						class="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
					>
						<CalendarIcon class="size-4" />
						<span class="font-medium">{formatDisplayDate(selectedDateValue)}</span>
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

				<Button variant="outline" size="icon" onclick={goToNextDay} disabled={!canGoToNextDay()}>
					<ChevronRight class="size-4" />
				</Button>
			</div>
		</div>

		<div
			class="pointer-events-none absolute end-6 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-50"
		>
			<div class="pointer-events-auto">
				<Button
					size="lg"
					class="h-14 w-14 rounded-full shadow-lg"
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
	<AddSessionDrawer
		bind:open={addSessionOpen}
		userId={data.user.id}
		selectedDate={selectedDateValue}
		onOpenChange={(open) => (addSessionOpen = open)}
		onSessionCreated={handleSessionUpdated}
	/>
{/if}
