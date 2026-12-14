<script lang="ts">
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { formatDuration, formatTimeRange, jsDateToCalendarDate } from '#lib/time/index.js';
	import type { ManualSessionDto } from '#lib/tracker/dtos.js';
	import { Ellipsis, PencilLine, Trash } from '@lucide/svelte';
	import SessionNote from './SessionNote.svelte';

	let {
		session,
		onmodify,
		ondelete
	}: {
		session: ManualSessionDto;
		onmodify: () => void;
		ondelete: () => void;
	} = $props();
	const times = $derived(formatTimeRange(session.startedAt, session.stoppedAt));
	const days = $derived(
		session.stoppedAt
			? jsDateToCalendarDate(session.stoppedAt).compare(jsDateToCalendarDate(session.startedAt))
			: 0
	);
</script>

{#snippet actions(Item: typeof DropdownMenu.Item | typeof ContextMenu.Item)}
	<Item onSelect={onmodify}><PencilLine /> Modify</Item>
	<Item variant="destructive" onSelect={ondelete}><Trash /> Delete</Item>
{/snippet}

<li
	data-session={session.id}
	class="relative ps-5 not-last:before:absolute not-last:before:inset-s-1 not-last:before:top-5 not-last:before:h-full not-last:before:w-px not-last:before:bg-border"
>
	<span
		class="absolute inset-s-0 top-4 size-2 rounded-full bg-primary ring-4 ring-popover"
		aria-hidden="true"
	></span>
	<ContextMenu.Root>
		<ContextMenu.Trigger class="block py-0.5">
			<div class="flex flex-wrap items-center gap-x-2 tabular-nums">
				<span class="font-medium">
					{times}{#if days > 0}<span class="ms-1 text-xs text-muted-foreground">+{days}d</span>{/if}
				</span>
				<span class="ms-auto text-sm text-muted-foreground">
					{formatDuration(session.duration)}
				</span>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger
						class={buttonVariants({ variant: 'ghost', size: 'icon' })}
						aria-label={`Actions for session ${times}`}
					>
						<Ellipsis />
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end">
						{@render actions(DropdownMenu.Item)}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
			{#if session.notes}
				<div class="pe-4 pb-3 text-sm leading-relaxed text-muted-foreground">
					<SessionNote text={session.notes} label={times} />
				</div>
			{/if}
		</ContextMenu.Trigger>
		<ContextMenu.Content>
			{@render actions(ContextMenu.Item)}
		</ContextMenu.Content>
	</ContextMenu.Root>
</li>
