<script lang="ts">
	import { archiveActivity, deleteActivity, setActivityFavorite } from '#lib/api/data.remote.js';
	import { ActivityStatisticsDrawer } from '#lib/components/stats/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { trackerTabPersistedState } from '#lib/stores/tracker-view.js';
	import type { TrackerActivity } from '#lib/tracker/activity-projection.js';
	import { goto } from '$app/navigation';
	import { Archive, ChartBar, Pause, PencilLine, Play, Star, Trash2 } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import EditActivity from './EditActivity.svelte';

	interface Props {
		activity: TrackerActivity;
		categoryColor: string;
		categoryName: string;
		onActivitySelect?: (activityId: number, categoryName: string, activityName: string) => void;
		userId?: string;
		currentActivityId?: number | null;
		showFavoriteStar?: boolean;
	}

	let {
		activity,
		categoryColor,
		categoryName,
		onActivitySelect,
		userId = '',
		currentActivityId,
		showFavoriteStar = true
	}: Props = $props();

	let editActivityOpen = $state(false);
	let deleteDialogOpen = $state(false);
	let archiveDialogOpen = $state(false);
	let statisticsOpen = $state(false);
	let isDeleting = $state(false);
	let isArchiving = $state(false);
	let isUpdatingFavorite = $state(false);

	let isRunning = $derived(currentActivityId === activity.id);

	let currentDaily = $derived(activity.goals.current?.dailyGoal ?? null);
	let pendingDaily = $derived(activity.goals.pending?.dailyGoal ?? null);
	let hasPendingChange = $derived(activity.goals.pending !== null && pendingDaily !== currentDaily);

	function handleClick() {
		onActivitySelect?.(activity.id, categoryName, activity.name);
	}

	function handleModifyActivity() {
		editActivityOpen = true;
	}

	function handleArchiveActivity() {
		archiveDialogOpen = true;
	}

	function handleDeleteActivity() {
		deleteDialogOpen = true;
	}

	async function handleToggleFavorite() {
		if (!userId || isUpdatingFavorite) return;

		isUpdatingFavorite = true;
		const nextFavoriteState = !activity.favorite;

		try {
			await setActivityFavorite({
				id: activity.id,
				favorite: nextFavoriteState
			});

			toast.success(
				nextFavoriteState
					? `"${activity.name}" added to favorites`
					: `"${activity.name}" removed from favorites`
			);
		} catch (error) {
			console.error('Failed to update favorite activity:', error);
			toast.error('Failed to update favorites');
		} finally {
			isUpdatingFavorite = false;
		}
	}

	async function confirmArchive() {
		if (!userId || isArchiving) return;

		isArchiving = true;
		const wasArchived = activity.archived;
		const actionName = wasArchived ? 'unarchived' : 'archived';
		const targetArchived = !wasArchived;
		const nameSnapshot = activity.name;
		const idSnapshot = activity.id;

		try {
			await archiveActivity({
				id: idSnapshot,
				archived: targetArchived
			});

			if (wasArchived) {
				toast.success(`"${nameSnapshot}" ${actionName}`);
			} else {
				toast.success(`"${nameSnapshot}" ${actionName}`, {
					description: 'Find it in Archived — switch via the header button.',
					duration: 6000,
					action: {
						label: 'Undo',
						onClick: async () => {
							try {
								await archiveActivity({ id: idSnapshot, archived: false });
								toast.success(`"${nameSnapshot}" unarchived`);
							} catch {
								toast.error('Failed to undo archive');
							}
						}
					},
					cancel: {
						label: 'View Archived',
						onClick: () => {
							trackerTabPersistedState.current = 'archived';
							goto('/');
						}
					}
				});
			}
			archiveDialogOpen = false;
		} catch (error) {
			console.error('Failed to archive activity:', error);
			toast.error(`Failed to ${activity.archived ? 'unarchive' : 'archive'} activity`);
		} finally {
			isArchiving = false;
		}
	}

	async function confirmDelete() {
		if (!userId || isDeleting) return;

		isDeleting = true;
		const activityName = activity.name;

		try {
			await deleteActivity({ id: activity.id });

			toast.success(`"${activityName}" deleted`);
			deleteDialogOpen = false;
		} catch (error) {
			console.error('Failed to delete activity:', error);
			toast.error('Failed to delete activity');
		} finally {
			isDeleting = false;
		}
	}

	function handleActivityUpdated() {
		editActivityOpen = false;
	}
</script>

<ContextMenu.Root>
	<ContextMenu.Trigger>
		<button
			type="button"
			class="relative flex w-full flex-col items-start gap-2 overflow-hidden rounded-xl border p-3 text-left transition-colors duration-200 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none {activity.archived
				? 'opacity-60'
				: ''} {isRunning
				? 'border-[color-mix(in_oklab,var(--primary)_55%,var(--border))] bg-[color-mix(in_oklab,var(--primary)_7%,var(--card))] ring-1 ring-[color-mix(in_oklab,var(--primary)_30%,transparent)]'
				: 'border-border bg-card'}"
			style="--category-color: {categoryColor}"
			onclick={handleClick}
			aria-pressed={isRunning}
			aria-label={isRunning ? `Pause ${activity.name}` : `Start ${activity.name}`}
		>
			<span class="flex w-full items-start justify-between gap-1">
				<span
					class="flex min-w-0 items-center gap-x-1 text-sm font-medium text-foreground"
				>
					<span class="truncate" title={activity.name}>{activity.name}</span>
					{#if activity.favorite && showFavoriteStar}
						<Star class="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-hidden="true" />
					{/if}
					{#if activity.archived}
						<span class="shrink-0 text-xs font-normal text-muted-foreground">(Archived)</span>
					{/if}
				</span>

				<span class="relative mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true">
					<Play
						class="absolute inset-0 m-auto size-4 transition-[opacity,scale] duration-150 ease-out {isRunning
							? 'scale-25 opacity-0'
							: 'scale-100 opacity-100'}"
					/>
					<Pause
						class="absolute inset-0 m-auto size-4 text-primary transition-[opacity,scale] duration-150 ease-out {isRunning
							? 'scale-100 opacity-100'
							: 'scale-25 opacity-0'}"
					/>
				</span>
			</span>

			<span class="flex min-w-0 items-center gap-1.5">
				<span
					class="grid size-6 shrink-0 place-items-center rounded-md bg-[color-mix(in_oklab,var(--category-color)_12%,transparent)] text-sm leading-none"
					aria-hidden="true"
				>
					{activity.icon}
				</span>
				{#if currentDaily != null}
					<span class="truncate text-xs text-muted-foreground">
						Goal: {currentDaily} min/day
						{#if hasPendingChange}
							{#if pendingDaily != null}
								→ {pendingDaily} from {activity.goals.effectiveDate ?? 'tomorrow'}
							{:else}
								(ends {activity.goals.effectiveDate ?? 'tomorrow'})
							{/if}
						{/if}
					</span>
				{:else if pendingDaily != null}
					<span class="truncate text-xs text-muted-foreground">
						Goal from {activity.goals.effectiveDate ?? 'tomorrow'}: {pendingDaily} min/day
					</span>
				{/if}
			</span>
		</button>
	</ContextMenu.Trigger>
	<ContextMenu.Content>
		<ContextMenu.Item onSelect={handleModifyActivity}>
			<PencilLine />
			Modify
		</ContextMenu.Item>
		<ContextMenu.Item onSelect={() => (statisticsOpen = true)}>
			<ChartBar />
			Statistics
		</ContextMenu.Item>
		<ContextMenu.Item onSelect={handleToggleFavorite} disabled={isUpdatingFavorite}>
			<Star />
			{activity.favorite ? 'Remove from favorites' : 'Add to favorites'}
		</ContextMenu.Item>
		<ContextMenu.Item onSelect={handleArchiveActivity}>
			<Archive />
			{activity.archived ? 'Unarchive' : 'Archive'}
		</ContextMenu.Item>
		<ContextMenu.Separator />
		<ContextMenu.Item
			onSelect={handleDeleteActivity}
			class="text-destructive focus:text-destructive"
		>
			<Trash2 />
			Delete
		</ContextMenu.Item>
	</ContextMenu.Content>
</ContextMenu.Root>

<EditActivity bind:open={editActivityOpen} {activity} onActivityUpdated={handleActivityUpdated} />

<ActivityStatisticsDrawer
	bind:open={statisticsOpen}
	activity={{ id: activity.id, name: activity.name, icon: activity.icon }}
	onOpenChange={(open) => (statisticsOpen = open)}
/>

<Dialog.Root bind:open={archiveDialogOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{activity.archived ? 'Unarchive' : 'Archive'} Activity</Dialog.Title>
			<Dialog.Description>
				Are you sure you want to {activity.archived ? 'unarchive' : 'archive'} "{activity.name}"?
				{#if !activity.archived}
					Archived activities won't appear in the main list but can be viewed in Archived (header
					button).
				{/if}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (archiveDialogOpen = false)} disabled={isArchiving}>
				Cancel
			</Button>
			<Button onclick={confirmArchive} disabled={isArchiving}>
				{#if isArchiving}
					{activity.archived ? 'Unarchiving...' : 'Archiving...'}
				{:else}
					{activity.archived ? 'Unarchive' : 'Archive'}
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={deleteDialogOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Delete Activity</Dialog.Title>
			<Dialog.Description>
				Are you sure you want to delete "{activity.name}"? This will also delete all associated time
				sessions. This action cannot be undone.
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteDialogOpen = false)} disabled={isDeleting}>
				Cancel
			</Button>
			<Button variant="destructive" onclick={confirmDelete} disabled={isDeleting}>
				{isDeleting ? 'Deleting...' : 'Delete'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
