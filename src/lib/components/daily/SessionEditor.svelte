<script lang="ts">
	import { assembleDailyActivities } from '#lib/db/catalog.js';
	import {
		activitiesCollection,
		activityCategoriesCollection,
		categoriesCollection,
		sessionsCollection,
		tempId
	} from '#lib/db/collections.js';
	import { useLiveQuery } from '@tanstack/svelte-db';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import * as Drawer from '#lib/components/ui/drawer/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { calendarDateToJSDate, formatDuration, jsDateToCalendarDate } from '#lib/time/index.js';
	import type { ManualSessionDto, SessionDetailsDto } from '#lib/tracker/dtos.js';
	import { SESSION_NOTES_MAX_LENGTH } from '#lib/tracker/session-notes.js';
	import { type CalendarDate, getLocalTimeZone, today } from '@internationalized/date';
	import { ChevronsUpDown, Clock, Plus } from '@lucide/svelte';
	import { untrack } from 'svelte';
	import { toast } from 'svelte-sonner';
	import SessionTimeField from './SessionTimeField.svelte';

	interface Props {
		selectedDate?: CalendarDate;
		session?: SessionDetailsDto;
		onSessionUpdated?: (updated: ManualSessionDto) => void;
		onClose: () => void;
	}

	let { selectedDate, session, onSessionUpdated, onClose }: Props = $props();

	// Each drawer mounts a fresh editor. Keep its draft independent of query refreshes.
	const original = untrack(() => session);
	const initialDate = untrack(() => selectedDate);
	const maxDate = original ? undefined : today(getLocalTimeZone());
	const notesId = original ? 'modify-session-notes' : 'add-session-notes';
	const formId = $props.id();

	let startDate = $state(original ? jsDateToCalendarDate(original.startedAt) : initialDate);
	let endDate = $state(
		original?.stoppedAt ? jsDateToCalendarDate(original.stoppedAt) : initialDate
	);
	let startTime = $state(original ? inputTime(original.startedAt) : '09:00');
	let endTime = $state(original ? inputTime(original.stoppedAt) : '10:00');
	let notes = $state(original?.notes ?? '');
	let activityId = $state(original?.activity.id);
	let activityPopoverOpen = $state(false);
	let saving = $state(false);
	let error = $state<string | null>(null);

	const activitiesLiveQuery = useLiveQuery((q) => q.from({ activity: activitiesCollection }));
	const categoriesLiveQuery = useLiveQuery((q) => q.from({ category: categoriesCollection }));
	const linksLiveQuery = useLiveQuery((q) => q.from({ link: activityCategoriesCollection }));
	const activitiesLoading = $derived(
		activitiesLiveQuery.isLoading || categoriesLiveQuery.isLoading || linksLiveQuery.isLoading
	);
	const activities = $derived.by(() =>
		assembleDailyActivities(
			activitiesLiveQuery.data ?? [],
			linksLiveQuery.data ?? [],
			categoriesLiveQuery.data ?? []
		)
	);
	const currentActivity = $derived(
		activities.find((activity) => activity.id === activityId) ?? original?.activity
	);

	function revealFocusedField() {
		const field = document.activeElement;
		if (
			(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) &&
			field.form?.id === formId
		) {
			field.scrollIntoView({ block: 'nearest' });
		}
	}

	function inputTime(date: Date | null) {
		return date?.toTimeString().slice(0, 5) ?? '';
	}

	function sessionTime(day: CalendarDate | undefined, time: string, recorded?: Date | null) {
		if (!day || !time) return null;
		// The inputs show minutes. Preserve the exact timestamp for each unchanged field.
		if (
			recorded &&
			day.compare(jsDateToCalendarDate(recorded)) === 0 &&
			time === inputTime(recorded)
		) {
			return recorded;
		}
		return calendarDateToJSDate(day, time);
	}

	const startedAt = $derived(sessionTime(startDate, startTime, original?.startedAt));
	const stoppedAt = $derived(sessionTime(endDate, endTime, original?.stoppedAt));
	const duration = $derived(
		startedAt && stoppedAt && stoppedAt > startedAt
			? Math.floor((stoppedAt.getTime() - startedAt.getTime()) / 1000)
			: null
	);
	const durationColor = $derived(
		!duration ? 'text-muted-foreground' : duration < 300 ? 'text-destructive' : 'text-foreground'
	);

	async function handleSave(event: SubmitEvent) {
		event.preventDefault();
		if (!activityId) {
			error = 'Please select an activity';
			return;
		}
		if (!startedAt || !stoppedAt) {
			error = 'Please select both start and end dates';
			return;
		}
		if (stoppedAt <= startedAt) {
			error = 'End time must be after start time';
			return;
		}
		if (!original && startedAt > new Date()) {
			error = 'Start time cannot be in the future';
			return;
		}

		saving = true;
		error = null;
		try {
			const selectedActivityId = activityId;
			const durationSeconds = Math.floor((stoppedAt.getTime() - startedAt.getTime()) / 1000);
			const sessionNotes = notes.trim() || null;
			if (original) {
				const transaction = sessionsCollection.update(original.id, (draft) => {
					draft.activityId = selectedActivityId;
					draft.startedAt = startedAt;
					draft.stoppedAt = stoppedAt;
					draft.duration = durationSeconds;
					draft.isActive = false;
					draft.notes = sessionNotes;
				});
				await transaction.when('settled');
				const updated = sessionsCollection.get(original.id);
				toast.success('Session updated');
				if (updated) {
					onSessionUpdated?.({
						id: updated.id,
						activityId: updated.activityId,
						startedAt: updated.startedAt,
						stoppedAt: updated.stoppedAt,
						duration: updated.duration,
						notes: updated.notes
					});
				}
			} else {
				const transaction = sessionsCollection.insert({
					id: tempId(),
					activityId: selectedActivityId,
					startedAt,
					stoppedAt,
					duration: durationSeconds,
					isActive: false,
					notes: sessionNotes
				});
				await transaction.when('settled');
				toast.success('Session added successfully');
			}
			onClose();
		} catch (err) {
			const message = original ? 'Failed to update session' : 'Failed to create session';
			error = err instanceof Error ? err.message : message;
			if (original) toast.error(message);
		} finally {
			saving = false;
		}
	}
</script>

<form
	bind:clientHeight={null, revealFocusedField}
	id={formId}
	method="post"
	onsubmit={handleSave}
	class="mx-auto min-h-0 w-full max-w-md flex-1 overflow-y-auto overscroll-contain"
>
	<Drawer.Header>
		<Drawer.Title class="text-center">
			<div class="mb-2 flex items-center justify-center gap-2">
				{#if original}
					<span class="text-xl">{currentActivity?.icon}</span>
					<span class="font-semibold">Modify Session</span>
				{:else}
					<Plus class="h-5 w-5" />
					<span class="font-semibold">Add Manual Session</span>
				{/if}
			</div>
			<div class="text-sm font-normal text-muted-foreground">
				{original ? currentActivity?.name : 'Log a past activity'}
			</div>
		</Drawer.Title>
	</Drawer.Header>

	<div class="space-y-4 px-4 pb-4">
		<div class="rounded-lg bg-muted/50 p-3 text-center">
			<div class="mb-1 flex items-center justify-center gap-2">
				<Clock class="h-4 w-4 text-muted-foreground" />
				<span class="text-sm font-medium">Duration</span>
			</div>
			<div class="text-2xl font-bold {durationColor}">{formatDuration(duration)}</div>
			{#if duration === null && startedAt && stoppedAt}
				<div class="mt-1 text-xs text-destructive">End time must be after start time</div>
			{/if}
		</div>

		{#if error}
			<div role="alert" class="rounded-md bg-destructive/10 p-3">
				<p class="text-sm text-destructive">{error}</p>
			</div>
		{/if}

		<div class="space-y-2">
			<Label for="{formId}-activity" class="text-sm font-medium">Activity</Label>
			{#if !original && (activitiesLoading || !activities.length)}
				<div class="rounded-md border p-3 text-center text-sm text-muted-foreground">
					{activitiesLoading
						? 'Loading activities...'
						: 'No activities found. Create an activity first.'}
				</div>
			{:else}
				<Popover.Root bind:open={activityPopoverOpen}>
					<Popover.Trigger id="{formId}-activity">
						{#snippet child({ props })}
							<Button
								{...props}
								variant="outline"
								role="combobox"
								aria-expanded={activityPopoverOpen}
								class="w-full justify-between font-normal"
								disabled={saving}
							>
								{#if currentActivity}
									<span class="flex min-w-0 items-center gap-2">
										<span class="shrink-0">{currentActivity.icon}</span>
										<span class="truncate">{currentActivity.name}</span>
									</span>
								{:else}
									<span class="text-muted-foreground">Select an activity</span>
								{/if}
								<ChevronsUpDown class="ms-2 size-4 shrink-0 opacity-50" />
							</Button>
						{/snippet}
					</Popover.Trigger>
					<Popover.Content class="w-(--bits-popover-anchor-width) p-0" align="start">
						<Command.Root value={String(activityId ?? '')}>
							<Command.Input placeholder="Search activities..." />
							<Command.List>
								{#if activitiesLoading}
									<div class="py-6 text-center text-sm text-muted-foreground">
										Loading activities...
									</div>
								{:else}
									<Command.Empty>No activities found.</Command.Empty>
									<Command.Group>
										{#each activities as activity (activity.id)}
											<Command.Item
												value={String(activity.id)}
												keywords={[activity.name]}
												onSelect={() => {
													activityId = activity.id;
													activityPopoverOpen = false;
												}}
											>
												<span class="flex min-w-0 items-center gap-2">
													<span class="shrink-0">{activity.icon}</span>
													<span class="truncate">{activity.name}</span>
													{#if activity.categories.length > 0}
														<span class="truncate text-xs text-muted-foreground">
															({activity.categories[0].name})
														</span>
													{/if}
												</span>
											</Command.Item>
										{/each}
									</Command.Group>
								{/if}
							</Command.List>
						</Command.Root>
					</Popover.Content>
				</Popover.Root>
			{/if}
		</div>
	</div>

	<div class="space-y-4 px-4 {original ? 'pb-4' : 'pb-6'}">
		<SessionTimeField
			label="START TIME"
			bind:date={startDate}
			bind:time={startTime}
			{maxDate}
			disabled={saving}
		/>
		<SessionTimeField
			label="END TIME"
			bind:date={endDate}
			bind:time={endTime}
			{maxDate}
			disabled={saving}
		/>
		<div class="space-y-2">
			<div class="flex items-baseline justify-between gap-3">
				<Label for={notesId} class="text-sm font-medium">Notes (optional)</Label>
				<span class="text-xs text-muted-foreground tabular-nums">
					{notes.length.toLocaleString('en-US')} / {SESSION_NOTES_MAX_LENGTH.toLocaleString(
						'en-US'
					)}
				</span>
			</div>
			<Textarea
				class="field-sizing-fixed scroll-my-3 overflow-y-auto"
				data-vaul-no-drag
				id={notesId}
				bind:value={notes}
				rows={4}
				maxlength={SESSION_NOTES_MAX_LENGTH}
				disabled={saving}
			/>
		</div>
	</div>

	<Drawer.Footer>
		<Button type="submit" size="lg" disabled={saving || !activityId}>
			{#if original}
				{saving ? 'Saving...' : 'Save Changes'}
			{:else}
				{saving ? 'Adding...' : 'Add Session'}
			{/if}
		</Button>
		<Button size="lg" variant="outline" onclick={onClose} disabled={saving}>Cancel</Button>
	</Drawer.Footer>
</form>
