<script lang="ts">
	import SessionNote from '#lib/components/sessions/SessionNote.svelte';
	import ActivityMenuItems from '#lib/components/stats/ActivityMenuItems.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import { formatDuration, formatTimeRange } from '#lib/time/index.js';
	import type { DailySessionDto } from '#lib/tracker/dtos.js';
	import { PencilLine, Trash } from '@lucide/svelte';
	import DeleteSessionDialog from './DeleteSessionDialog.svelte';
	import ModifySessionDrawer from './ModifySessionDrawer.svelte';

	let { session }: { session: DailySessionDto } = $props();

	let modifyDialogOpen = $state(false);
	let deleteDialogOpen = $state(false);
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
					<SessionNote text={session.notes} label={session.activity.name} />
				</div>
			{/if}
		</div>
	</ContextMenu.Trigger>

	<ContextMenu.Content>
		<ContextMenu.Item onSelect={() => (modifyDialogOpen = true)}>
			<PencilLine />
			Modify
		</ContextMenu.Item>
		<ActivityMenuItems activity={session.activity} />
		<ContextMenu.Separator />
		<ContextMenu.Item onSelect={() => (deleteDialogOpen = true)} variant="destructive">
			<Trash />
			Delete
		</ContextMenu.Item>
	</ContextMenu.Content>
</ContextMenu.Root>

<ModifySessionDrawer
	open={modifyDialogOpen}
	{session}
	onOpenChange={(open) => (modifyDialogOpen = open)}
/>
<DeleteSessionDialog
	open={deleteDialogOpen}
	{session}
	onOpenChange={(open) => (deleteDialogOpen = open)}
/>
