<script lang="ts">
	import type { DrawerActivity } from '#lib/components/stats/activity-drawers.js';
	import { Button, buttonVariants } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Drawer from '#lib/components/ui/drawer/index.js';
	import { formatShortDate } from '#lib/time/index.js';
	import {
		getLocalTimeZone,
		today,
		toCalendarDate,
		type CalendarDate
	} from '@internationalized/date';
	import { ArrowUp, CalendarDays, X } from '@lucide/svelte';
	import SessionTimeline from './SessionTimeline.svelte';

	let { open = $bindable(), activity }: { open: boolean; activity: DrawerActivity } = $props();
	let calendarOpen = $state(false);
	let jumpDate = $state<CalendarDate>();
	const iconButton = buttonVariants({ variant: 'ghost', size: 'icon' });
</script>

<Drawer.Root bind:open>
	<Drawer.Content class="drawer-expanded">
		<div class="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
			<Drawer.Header class="flex-row items-center gap-2 pb-3">
				<span
					aria-hidden="true"
					class="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-xl"
				>
					{activity.icon}
				</span>
				<div class="min-w-0 flex-1 text-start">
					<Drawer.Title class="truncate text-base font-semibold">{activity.name}</Drawer.Title>
					<Drawer.Description class="text-sm text-muted-foreground">Sessions</Drawer.Description>
				</div>
				<Dialog.Root bind:open={calendarOpen}>
					<Dialog.Trigger class={iconButton} aria-label="Jump to date">
						<CalendarDays />
					</Dialog.Trigger>
					<Dialog.Content class="max-h-[90dvh] w-auto max-w-fit overflow-y-auto p-4">
						<Dialog.Header><Dialog.Title>Jump to date</Dialog.Title></Dialog.Header>
						<Calendar
							type="single"
							initialFocus
							captionLayout="dropdown"
							value={jumpDate}
							maxValue={today(getLocalTimeZone())}
							onValueChange={(date) => {
								if (date) jumpDate = toCalendarDate(date);
								calendarOpen = false;
							}}
						/>
					</Dialog.Content>
				</Dialog.Root>
				<Drawer.Close class={iconButton} aria-label="Close sessions"><X /></Drawer.Close>
			</Drawer.Header>
			{#if jumpDate}
				<div class="mx-4 mb-2 flex items-center justify-between rounded-lg bg-muted ps-3 text-sm">
					{formatShortDate(jumpDate)}
					<Button variant="ghost" size="sm" onclick={() => (jumpDate = undefined)}>
						<ArrowUp /> Back to latest
					</Button>
				</div>
			{/if}
			{#if open}
				{#key jumpDate}
					<SessionTimeline {activity} {jumpDate} />
				{/key}
			{/if}
		</div>
	</Drawer.Content>
</Drawer.Root>
