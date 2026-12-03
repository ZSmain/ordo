<script lang="ts">
	import { createManualSession, getActivitiesForUser } from '#lib/api/daily.remote.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import * as Drawer from '#lib/components/ui/drawer/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { CalendarDate, getLocalTimeZone, today } from '@internationalized/date';
	import { ChevronDown, ChevronsUpDown, Clock, Plus } from '@lucide/svelte';
	import { formatDuration } from '#lib/time/index.js';
	import { toast } from 'svelte-sonner';

	interface Activity {
		id: number;
		name: string;
		icon: string;
		categories: Array<{
			id: number;
			name: string;
			color: string;
			icon: string;
		}>;
	}

	interface Props {
		userId: string;
		selectedDate: CalendarDate;
		onOpenChange: (open: boolean) => void;
		onSessionCreated: () => void;
	}

	let { userId, selectedDate, onOpenChange, onSessionCreated }: Props = $props();

	function getInitialSelectedDate() {
		return selectedDate;
	}

	let selectedActivityId = $state('');
	let startDateValue = $state<CalendarDate | undefined>(getInitialSelectedDate());
	let startTime = $state('09:00');
	let endDateValue = $state<CalendarDate | undefined>(getInitialSelectedDate());
	let endTime = $state('10:00');
	let notes = $state('');
	let startPopoverOpen = $state(false);
	let endPopoverOpen = $state(false);
	let activityPopoverOpen = $state(false);
	let loading = $state(false);
	let error = $state<string | null>(null);

	const activitiesQuery = $derived(userId ? getActivitiesForUser() : null);

	function calendarDateToJSDate(calendarDate: CalendarDate, timeStr: string): Date {
		const [hours, minutes] = timeStr.split(':').map(Number);
		return new Date(
			calendarDate.year,
			calendarDate.month - 1,
			calendarDate.day,
			hours,
			minutes,
			0,
			0
		);
	}

	function adjustTime(field: 'start' | 'end', minutes: number) {
		const currentDateValue = field === 'start' ? startDateValue : endDateValue;
		const currentTimeStr = field === 'start' ? startTime : endTime;

		if (!currentDateValue) return;

		const currentDateTime = calendarDateToJSDate(currentDateValue, currentTimeStr);
		currentDateTime.setMinutes(currentDateTime.getMinutes() + minutes);

		const newCalendarDate = new CalendarDate(
			currentDateTime.getFullYear(),
			currentDateTime.getMonth() + 1,
			currentDateTime.getDate()
		);
		const newTimeStr = currentDateTime.toTimeString().slice(0, 5);

		if (field === 'start') {
			startDateValue = newCalendarDate;
			startTime = newTimeStr;
		} else {
			endDateValue = newCalendarDate;
			endTime = newTimeStr;
		}
	}

	async function handleSave() {
		if (!selectedActivityId) {
			error = 'Please select an activity';
			return;
		}

		if (!startDateValue || !endDateValue) {
			error = 'Please select both start and end dates';
			return;
		}

		try {
			loading = true;
			error = null;

			const startDateTime = calendarDateToJSDate(startDateValue, startTime);
			const endDateTime = calendarDateToJSDate(endDateValue, endTime);

			if (endDateTime <= startDateTime) {
				error = 'End time must be after start time';
				return;
			}

			if (startDateTime > new Date()) {
				error = 'Start time cannot be in the future';
				return;
			}

			await createManualSession({
				activityId: parseInt(selectedActivityId),
				startedAt: startDateTime.toISOString(),
				stoppedAt: endDateTime.toISOString(),
				notes: notes.trim() || undefined
			});

			toast.success('Session added successfully');
			onSessionCreated();
			onOpenChange(false);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create session';
		} finally {
			loading = false;
		}
	}

	function handleCancel() {
		onOpenChange(false);
	}

	let currentDuration = $derived.by(() => {
		if (!startDateValue || !endDateValue || !startTime || !endTime) {
			return null;
		}

		try {
			const startDateTime = calendarDateToJSDate(startDateValue, startTime);
			const endDateTime = calendarDateToJSDate(endDateValue, endTime);

			if (endDateTime <= startDateTime) {
				return null;
			}

			return Math.floor((endDateTime.getTime() - startDateTime.getTime()) / 1000);
		} catch {
			return null;
		}
	});

	function getDurationColor(duration: number | null): string {
		if (!duration || duration <= 0) return 'text-muted-foreground';
		if (duration < 300) return 'text-orange-600 dark:text-orange-400';
		if (duration < 3600) return 'text-blue-600 dark:text-blue-400';
		return 'text-green-600 dark:text-green-400';
	}

	let selectedActivity = $derived.by(() => {
		if (!selectedActivityId || !activitiesQuery?.current) return null;
		return (activitiesQuery.current as Activity[]).find(
			(activity) => activity.id === parseInt(selectedActivityId)
		);
	});
</script>

<div class="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col overflow-hidden">
	<Drawer.Header>
		<Drawer.Title class="text-center">
			<div class="mb-2 flex items-center justify-center gap-2">
				<Plus class="h-5 w-5" />
				<span class="font-semibold">Add Manual Session</span>
			</div>
			<div class="text-sm font-normal text-muted-foreground">Log a past activity</div>
		</Drawer.Title>
	</Drawer.Header>

	<div class="space-y-4 px-4 pb-4">
		<div class="rounded-lg bg-muted/50 p-3 text-center">
			<div class="mb-1 flex items-center justify-center gap-2">
				<Clock class="h-4 w-4 text-muted-foreground" />
				<span class="text-sm font-medium">Duration</span>
			</div>
			<div class="text-2xl font-bold {getDurationColor(currentDuration)}">
				{formatDuration(currentDuration)}
			</div>
			{#if currentDuration === null && startDateValue && endDateValue}
				<div class="mt-1 text-xs text-destructive">End time must be after start time</div>
			{/if}
		</div>

		{#if error}
			<div class="rounded-md bg-destructive/10 p-3">
				<p class="text-sm text-destructive">{error}</p>
			</div>
		{/if}

		<div class="space-y-2">
			<Label class="text-sm font-medium">Activity</Label>
			{#if activitiesQuery?.loading}
				<div class="rounded-md border p-3 text-center text-sm text-muted-foreground">
					Loading activities...
				</div>
			{:else if activitiesQuery?.current && activitiesQuery.current.length > 0}
				<Popover.Root bind:open={activityPopoverOpen}>
					<Popover.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="outline"
								role="combobox"
								aria-expanded={activityPopoverOpen}
								class="w-full justify-between font-normal"
								disabled={loading}
							>
								{#if selectedActivity}
									<span class="flex min-w-0 items-center gap-2">
										<span class="shrink-0">{selectedActivity.icon}</span>
										<span class="truncate">{selectedActivity.name}</span>
									</span>
								{:else}
									<span class="text-muted-foreground">Select an activity</span>
								{/if}
								<ChevronsUpDown class="ml-2 size-4 shrink-0 opacity-50" />
							</Button>
						{/snippet}
					</Popover.Trigger>
					<Popover.Content class="w-(--bits-popover-anchor-width) p-0" align="start">
						<Command.Root value={selectedActivityId}>
							<Command.Input placeholder="Search activities..." />
							<Command.List>
								<Command.Empty>No activities found.</Command.Empty>
								<Command.Group>
									{#each activitiesQuery.current as activity (activity.id)}
										<Command.Item
											value={String(activity.id)}
											keywords={[activity.name]}
											onSelect={() => {
												selectedActivityId = String(activity.id);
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
							</Command.List>
						</Command.Root>
					</Popover.Content>
				</Popover.Root>
			{:else}
				<div class="rounded-md border p-3 text-center text-sm text-muted-foreground">
					No activities found. Create an activity first.
				</div>
			{/if}
		</div>
	</div>

	<ScrollArea class="min-h-0 flex-1">
		<div class="space-y-4 px-4 pb-6">
			<div class="space-y-3 rounded-lg bg-muted/50 p-3">
				<Label class="block text-center text-xs font-medium tracking-wide text-muted-foreground">
					START TIME
				</Label>

				<div class="flex justify-center gap-2">
					<Popover.Root bind:open={startPopoverOpen}>
						<Popover.Trigger>
							<Button variant="outline" class="justify-between font-normal" disabled={loading}>
								{startDateValue
									? startDateValue.toDate(getLocalTimeZone()).toLocaleDateString()
									: 'Select date'}
								<ChevronDown />
							</Button>
						</Popover.Trigger>
						<Popover.Content class="w-auto overflow-hidden p-0" align="start">
							<Calendar
								type="single"
								bind:value={startDateValue}
								onValueChange={() => {
									startPopoverOpen = false;
								}}
								maxValue={today(getLocalTimeZone())}
								captionLayout="dropdown"
							/>
						</Popover.Content>
					</Popover.Root>
					<Input type="time" bind:value={startTime} disabled={loading} class="w-28 text-center" />
				</div>

				<div class="space-y-2 rounded-md bg-background/60 p-2">
					<div class="text-center text-xs text-muted-foreground">Quick Adjust</div>
					<div class="grid grid-cols-2 gap-3">
						<div class="grid grid-cols-3 gap-1">
							{#each [-30, -5, -1] as mins (mins)}
								<Button
									variant="outline"
									size="sm"
									onclick={() => adjustTime('start', mins)}
									disabled={loading}
									class="rounded-md px-2 text-xs"
								>
									{mins}m
								</Button>
							{/each}
						</div>
						<div class="grid grid-cols-3 gap-1">
							{#each [1, 5, 30] as mins (mins)}
								<Button
									variant="outline"
									size="sm"
									onclick={() => adjustTime('start', mins)}
									disabled={loading}
									class="rounded-md px-2 text-xs"
								>
									+{mins}m
								</Button>
							{/each}
						</div>
					</div>
				</div>
			</div>

			<div class="space-y-3 rounded-lg bg-muted/50 p-3">
				<Label class="block text-center text-xs font-medium tracking-wide text-muted-foreground">
					END TIME
				</Label>

				<div class="flex justify-center gap-2">
					<Popover.Root bind:open={endPopoverOpen}>
						<Popover.Trigger>
							<Button variant="outline" class="justify-between font-normal" disabled={loading}>
								{endDateValue
									? endDateValue.toDate(getLocalTimeZone()).toLocaleDateString()
									: 'Select date'}
								<ChevronDown />
							</Button>
						</Popover.Trigger>
						<Popover.Content class="w-auto overflow-hidden p-0" align="start">
							<Calendar
								type="single"
								bind:value={endDateValue}
								onValueChange={() => {
									endPopoverOpen = false;
								}}
								maxValue={today(getLocalTimeZone())}
								captionLayout="dropdown"
							/>
						</Popover.Content>
					</Popover.Root>
					<Input type="time" bind:value={endTime} disabled={loading} class="w-28 text-center" />
				</div>

				<div class="space-y-2 rounded-md bg-background/60 p-2">
					<div class="text-center text-xs text-muted-foreground">Quick Adjust</div>
					<div class="grid grid-cols-2 gap-3">
						<div class="grid grid-cols-3 gap-1">
							{#each [-30, -5, -1] as mins (mins)}
								<Button
									variant="outline"
									size="sm"
									onclick={() => adjustTime('end', mins)}
									disabled={loading}
									class="rounded-md px-2 text-xs"
								>
									{mins}m
								</Button>
							{/each}
						</div>
						<div class="grid grid-cols-3 gap-1">
							{#each [1, 5, 30] as mins (mins)}
								<Button
									variant="outline"
									size="sm"
									onclick={() => adjustTime('end', mins)}
									disabled={loading}
									class="rounded-md px-2 text-xs"
								>
									+{mins}m
								</Button>
							{/each}
						</div>
					</div>
				</div>
			</div>

			<div class="space-y-2">
				<Label class="text-sm font-medium">Notes (optional)</Label>
				<Input
					bind:value={notes}
					placeholder="Add any notes about this session..."
					disabled={loading}
				/>
			</div>
		</div>
	</ScrollArea>
</div>

<Drawer.Footer class="mx-auto w-full max-w-md shrink-0">
	<Button size="lg" onclick={handleSave} disabled={loading || !selectedActivityId}>
		{loading ? 'Adding...' : 'Add Session'}
	</Button>
	<Button size="lg" variant="outline" onclick={handleCancel} disabled={loading}>Cancel</Button>
</Drawer.Footer>
