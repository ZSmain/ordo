<script lang="ts">
	import { page } from '$app/state';
	import {
		getArchivedCategoriesWithActivities,
		getCategoriesWithActivities
	} from '#lib/api/data.remote.js';
	import {
		ActivityList,
		CategorySelector,
		CreateDrawer,
		type CreateTab,
		EmptyState,
		FavoriteActivities,
		FloatingAddButton,
		SessionNoteDrawer,
		type SessionNoteTarget,
		Timer
	} from '#lib/components/tracker/index.js';
	import ActivityCard from '#lib/components/tracker/ActivityCard.svelte';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import {
		calculateElapsedTime,
		selectionStore,
		timerStore,
		trackerSessionController,
		trackerTabPersistedState
	} from '#lib/stores/index.js';
	import { formatDuration } from '#lib/time/index.js';
	import { toast } from 'svelte-sonner';
	import type { TrackerTab } from '#lib/stores/tracker-view.js';
	import {
		projectFavoriteActivities,
		projectSelectedActivities
	} from '#lib/tracker/activity-projection.js';
	import { Archive, LayoutGrid, Star } from '@lucide/svelte';
	import { onMount } from 'svelte';

	let showCreate = $state(false);
	let createTab = $state<CreateTab>('activity');

	let noteTarget = $state<SessionNoteTarget | null>(null);
	let noteOpen = $state(false);

	function openNoteDrawer(target: SessionNoteTarget) {
		noteTarget = target;
		noteOpen = true;
	}

	const currentTab = $derived(trackerTabPersistedState.current);

	const tabOrder: TrackerTab[] = ['activities', 'favorites', 'archived'];

	const user = $derived(page.data?.user);

	const categoriesQuery = $derived(user ? getCategoriesWithActivities() : null);
	const archivedCategoriesQuery = $derived(
		user && currentTab === 'archived' ? getArchivedCategoriesWithActivities() : null
	);

	const selectorQuery = $derived(
		currentTab === 'archived' ? archivedCategoriesQuery : categoriesQuery
	);

	function openCreate(tab: CreateTab) {
		createTab = tab;
		showCreate = true;
	}

	const fabCreateTab = $derived(
		(categoriesQuery?.current ?? []).some((category) => category.id !== 0) ? 'activity' : 'category'
	);

	const selectedActivities = $derived.by(() =>
		projectSelectedActivities(categoriesQuery?.current, selectionStore.current)
	);

	function handleCategorySelectionChange(categoryIds: string[]) {
		selectionStore.setSelectedCategories(categoryIds);
	}

	function handleFilterModeChange(mode: 'AND' | 'OR') {
		selectionStore.setFilterMode(mode);
	}

	function handleClearCategorySelection() {
		selectionStore.reset();
	}

	function captureActiveSession(): SessionNoteTarget | null {
		const active = timerStore.current;
		if (!active.isActive) return null;

		return {
			sessionId: active.sessionId ?? -1,
			activityId: active.activityId,
			activityName: active.activityName,
			categoryName: active.categoryName,
			startedAt: active.startTime,
			stoppedAt: null,
			durationSeconds: calculateElapsedTime(active),
			initialNotes: active.notes ?? ''
		};
	}

	function buildNoteTarget(
		stopped: {
			id: number;
			activityId: number;
			duration: number | null;
			notes: string | null;
			startedAt: Date;
			stoppedAt: Date | null;
		},
		ended: SessionNoteTarget
	): SessionNoteTarget {
		return {
			sessionId: stopped.id,
			activityId: stopped.activityId,
			activityName: ended.activityName,
			categoryName: ended.categoryName,
			startedAt: new Date(stopped.startedAt).getTime(),
			stoppedAt: stopped.stoppedAt
				? new Date(stopped.stoppedAt).getTime()
				: (ended.stoppedAt ?? null),
			durationSeconds: stopped.duration ?? ended.durationSeconds,
			initialNotes: stopped.notes ?? ended.initialNotes
		};
	}

	function openRunningNote() {
		const running = captureActiveSession();
		if (running) {
			openNoteDrawer(running);
		}
	}

	async function stopTimer() {
		if (!user?.id) return;

		const ended = captureActiveSession();
		const stopped = await trackerSessionController.stop();

		if (stopped && ended) {
			openNoteDrawer(buildNoteTarget(stopped, ended));
		}
	}

	async function handleActivitySelect(
		activityId: number,
		categoryName: string,
		activityName: string
	) {
		if (!user?.id) return;

		const ended = captureActiveSession();
		const result = await trackerSessionController.toggle({
			activityId,
			categoryName,
			activityName
		});

		if (!result || !ended) return;

		if (result.kind === 'stopped') {
			openNoteDrawer(buildNoteTarget(result.session, ended));
		} else if (result.kind === 'started' && ended.sessionId > 0) {
			const endedTarget: SessionNoteTarget = { ...ended, stoppedAt: Date.now() };
			toast(`${ended.activityName} ended`, {
				id: 'ended-session-note-prompt',
				description: formatDuration(ended.durationSeconds ?? 0),
				duration: Infinity,
				action: {
					label: ended.initialNotes.trim() ? 'Edit note' : 'Add note',
					onClick: () => {
						openNoteDrawer(endedTarget);
					}
				}
			});
		}
	}

	function handleVisibilityChange() {
		if (document.visibilityState === 'visible' && user?.id) {
			void trackerSessionController.reconcile();
		}
	}

	onMount(() => {
		const legacy = localStorage.getItem('ordo-show-favorites');
		if (legacy !== null && localStorage.getItem('ordo-tracker-tab') === null) {
			trackerTabPersistedState.current = legacy === 'true' ? 'favorites' : 'activities';
			localStorage.removeItem('ordo-show-favorites');
		}

		if (!tabOrder.includes(trackerTabPersistedState.current as TrackerTab)) {
			trackerTabPersistedState.current = 'activities';
		}

		if (user?.id) {
			void trackerSessionController.reconcile();
		}
	});

	const favoriteActivities = $derived.by(() => projectFavoriteActivities(categoriesQuery?.current));

	const hasActivitiesInSelection = $derived(
		selectedActivities.some((item) => !item.activity.archived)
	);

	const archivedSelectedActivities = $derived.by(() =>
		projectSelectedActivities(archivedCategoriesQuery?.current, selectionStore.current)
	);
</script>

<svelte:document onvisibilitychange={handleVisibilityChange} />

<svelte:head>
	<title>Ordo - Timer</title>
</svelte:head>

<ScrollArea class="h-full flex-1">
	<div class="p-4">
		{#if timerStore.current.isActive}
			<Timer onStop={stopTimer} />
		{:else if (categoriesQuery?.current?.length ?? 0) > 0}
			<div class="px-4 py-8 text-center">
				<div class="mb-2 text-xl font-semibold text-foreground">
					Click on activity to start tracking
				</div>
				<div class="text-sm text-muted-foreground">Right-click or long-press to edit or delete</div>
			</div>
			<Separator />
		{/if}

		{#if !categoriesQuery?.loading && !categoriesQuery?.error && (categoriesQuery?.current?.length ?? 0) === 0}
			<EmptyState type="no-categories" onCreateCategory={() => openCreate('category')} />
		{:else}
			<div class="mt-8 space-y-4">
				<div class="px-1">
					<Tabs.Root
						value={currentTab}
						onValueChange={(value) => {
							if (value && tabOrder.includes(value as TrackerTab)) {
								trackerTabPersistedState.current = value as TrackerTab;
							}
						}}
					>
						<Tabs.List variant="line" class="w-full justify-start">
							<Tabs.Trigger value="activities">
								<LayoutGrid class="size-4" />
								Categories
							</Tabs.Trigger>
							<Tabs.Trigger value="favorites">
								<Star class="size-4" />
								Favorites
							</Tabs.Trigger>
							<Tabs.Trigger value="archived">
								<Archive class="size-4" />
								Archived
							</Tabs.Trigger>
						</Tabs.List>
					</Tabs.Root>
				</div>

				{#if currentTab !== 'favorites'}
					<CategorySelector
						categories={selectorQuery?.current ?? []}
						selectedCategoryIds={selectionStore.current.selectedCategoryIds}
						filterMode={selectionStore.current.filterMode}
						onFilterModeChange={handleFilterModeChange}
						onClearSelection={handleClearCategorySelection}
						onSelectedCategoryIdsChange={handleCategorySelectionChange}
						loading={selectorQuery?.loading ?? false}
						error={selectorQuery?.error ?? null}
					/>
				{/if}

				<div class="content-panel">
					{#if currentTab === 'activities'}
						{#if selectionStore.current.selectedCategoryIds.length === 0}
							<EmptyState type="no-selection" />
						{:else if !hasActivitiesInSelection}
							<EmptyState type="no-activities" onCreateActivity={() => openCreate('activity')} />
						{:else}
							<ActivityList
								activities={selectedActivities}
								onActivitySelect={handleActivitySelect}
								currentActivityId={timerStore.current.activityId}
							/>
						{/if}
					{:else if currentTab === 'favorites'}
						<FavoriteActivities
							activities={favoriteActivities}
							onActivitySelect={handleActivitySelect}
							currentActivityId={timerStore.current.activityId}
						/>
					{:else if selectionStore.current.selectedCategoryIds.length === 0}
						<EmptyState type="no-selection" />
					{:else if archivedCategoriesQuery?.loading}
						<div class="py-6 text-center">
							<p class="text-sm text-muted-foreground">Loading archived activities...</p>
						</div>
					{:else if archivedSelectedActivities.length === 0}
						<div class="py-6 text-center">
							<p class="text-sm text-muted-foreground">
								No archived activities in selected categories
							</p>
							<p class="mt-1 text-xs text-muted-foreground">
								Archived items will appear here. Right-click to unarchive, view statistics, or
								delete.
							</p>
						</div>
					{:else}
						<div class="space-y-3">
							<div class="flex items-center justify-between gap-2">
								<h2 class="text-lg font-semibold text-foreground">Archived Activities</h2>
								<span class="text-xs text-muted-foreground">
									{archivedSelectedActivities.length} archived
								</span>
							</div>
							<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
								{#each archivedSelectedActivities as item (item.activity.id)}
									<ActivityCard
										activity={item.activity}
										categoryColor={item.categoryColor}
										categoryName={item.categoryName}
										onActivitySelect={handleActivitySelect}
										currentActivityId={timerStore.current.activityId}
									/>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</ScrollArea>

<FloatingAddButton onAdd={() => openCreate(fabCreateTab)} onAddNote={openRunningNote} />

<CreateDrawer bind:open={showCreate} bind:tab={createTab} />

<SessionNoteDrawer bind:open={noteOpen} target={noteTarget} />

<style>
	.content-panel {
		transition: opacity 0.25s ease;
	}

	@media (prefers-reduced-motion: reduce) {
		.content-panel {
			transition: none;
		}
	}
</style>
