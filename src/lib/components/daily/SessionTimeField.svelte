<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { calendarDateToJSDate, formatShortDate, jsDateToCalendarDate } from '#lib/time/index.js';
	import type { CalendarDate } from '@internationalized/date';
	import { ChevronDown } from '@lucide/svelte';

	interface Props {
		label: string;
		date: CalendarDate | undefined;
		time: string;
		maxDate?: CalendarDate;
		disabled: boolean;
	}

	let { label, date = $bindable(), time = $bindable(), maxDate, disabled }: Props = $props();
	const id = $props.id();
	let open = $state(false);

	function adjustTime(minutes: number) {
		if (!date) return;
		const adjusted = calendarDateToJSDate(date, time);
		adjusted.setMinutes(adjusted.getMinutes() + minutes);
		date = jsDateToCalendarDate(adjusted);
		time = adjusted.toTimeString().slice(0, 5);
	}
</script>

<div class="space-y-3 rounded-lg bg-muted/50 p-3">
	<Label for={id} class="block text-center text-xs font-medium tracking-wide text-muted-foreground">
		{label}
	</Label>
	<div class="flex justify-center gap-2">
		<Popover.Root bind:open>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button {...props} variant="outline" class="justify-between font-normal" {disabled}>
						{date ? formatShortDate(date) : 'Select date'}
						<ChevronDown />
					</Button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content class="w-auto overflow-hidden p-0" align="start">
				<Calendar
					type="single"
					bind:value={date}
					onValueChange={() => (open = false)}
					maxValue={maxDate}
					captionLayout="dropdown"
				/>
			</Popover.Content>
		</Popover.Root>
		<Input {id} type="time" bind:value={time} required {disabled} class="w-28 text-center" />
	</div>

	<div class="space-y-2 rounded-md bg-background/60 p-2">
		<div class="text-center text-xs text-muted-foreground">Quick Adjust</div>
		<div class="grid grid-cols-2 gap-3">
			{#each [[-30, -5, -1], [1, 5, 30]] as group (group)}
				<div class="grid grid-cols-3 gap-1">
					{#each group as minutes (minutes)}
						<Button
							variant="outline"
							size="sm"
							onclick={() => adjustTime(minutes)}
							{disabled}
							class="rounded-md px-2 text-xs"
						>
							{minutes > 0 ? '+' : ''}{minutes}m
						</Button>
					{/each}
				</div>
			{/each}
		</div>
	</div>
</div>
