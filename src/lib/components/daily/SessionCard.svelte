<script lang="ts">
	import { DeleteSessionDialog, ModifySessionDrawer } from '#lib/components/daily/index.js';
	import { ActivityStatisticsDrawer } from '#lib/components/stats/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import { formatDuration, formatTimeRange } from '#lib/time/index.js';
	import { ChartBar, PencilLine, Trash2 } from '@lucide/svelte';

	interface Props {
		session: {
			id: number;
			startedAt: Date;
			stoppedAt: Date | null;
			duration: number | null;
			notes: string | null;
			activity: {
				id: number;
				name: string;
				icon: string;
			};
			categories: Array<{
				id: number;
				name: string;
				color: string;
				icon: string;
			}>;
		};
		onSessionUpdated?: () => void;
	}

	let { session, onSessionUpdated }: Props = $props();

	let modifyDialogOpen = $state(false);
	let deleteDialogOpen = $state(false);
	let statisticsOpen = $state(false);
	let notesExpanded = $state(false);

	const isLongNote = $derived.by(() => {
		const notes = session.notes;
		if (!notes) return false;
		return notes.length > 280 || notes.split('\n').length > 3;
	});
</script>

<ContextMenu.Root>
	<ContextMenu.Trigger>
		<div
			class="rounded-lg border p-1 transition-opacity hover:opacity-90"
			style="background-color: {session.categories[0]
				? session.categories[0].color + '10'
				: 'var(--muted)'}"
		>
			<div class="flex items-start justify-between gap-2">
				<div class="flex min-w-0 flex-1 items-center gap-3">
					<span class="shrink-0 text-lg">{session.activity.icon}</span>

					<div class="min-w-0 flex-1">
						<div class="mb-1">
							<h3 class="truncate text-sm font-medium">
								{session.activity.name}
							</h3>
						</div>

						{#if session.categories.length > 0}
							<div class="mb-1 flex flex-wrap gap-x-3 gap-y-1">
								{#each session.categories as category (category.id)}
									<div class="flex items-center gap-1.5 text-xs text-muted-foreground">
										<span
											class="size-2.5 shrink-0 rounded-sm"
											style="background-color: {category.color};"
											aria-hidden="true"
										></span>
										<span>{category.name}</span>
									</div>
								{/each}
							</div>
						{/if}
					</div>
				</div>

				<div class="shrink-0 text-end">
					<Badge variant="secondary" class="text-xs">
						{formatDuration(session.duration)}
					</Badge>
					<div class="mt-1 text-xs text-muted-foreground">
						{formatTimeRange(session.startedAt, session.stoppedAt)}
					</div>
				</div>
			</div>

			{#if session.notes}
				<div class="mt-3 border-t pt-3 text-xs text-muted-foreground">
					<p class={['whitespace-pre-line', { 'line-clamp-3': !notesExpanded }]}>
						{session.notes}
					</p>
					{#if isLongNote}
						<button
							type="button"
							class="mt-1 font-medium text-foreground/70 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
							aria-expanded={notesExpanded}
							aria-label={`${notesExpanded ? 'Show less' : 'Show more'} note for ${session.activity.name}`}
							onclick={() => (notesExpanded = !notesExpanded)}
						>
							{notesExpanded ? 'Show less' : 'Show more'}
						</button>
					{/if}
				</div>
			{/if}
		</div>
	</ContextMenu.Trigger>

	<ContextMenu.Content>
		<ContextMenu.Item onSelect={() => (modifyDialogOpen = true)}>
			<PencilLine />
			Modify
		</ContextMenu.Item>
		<ContextMenu.Item onSelect={() => (statisticsOpen = true)}>
			<ChartBar />
			Statistics
		</ContextMenu.Item>
		<ContextMenu.Separator />
		<ContextMenu.Item
			onSelect={() => (deleteDialogOpen = true)}
			class="text-destructive focus:text-destructive"
		>
			<Trash2 />
			Delete
		</ContextMenu.Item>
	</ContextMenu.Content>
</ContextMenu.Root>

<ModifySessionDrawer
	bind:open={modifyDialogOpen}
	{session}
	onOpenChange={(open) => (modifyDialogOpen = open)}
	onSessionUpdated={() => onSessionUpdated?.()}
/>

<DeleteSessionDialog
	bind:open={deleteDialogOpen}
	{session}
	onOpenChange={(open) => (deleteDialogOpen = open)}
	onSessionDeleted={() => onSessionUpdated?.()}
/>

<ActivityStatisticsDrawer
	bind:open={statisticsOpen}
	activity={session.activity}
	onOpenChange={(open) => (statisticsOpen = open)}
/>
