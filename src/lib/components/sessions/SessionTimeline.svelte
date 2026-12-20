<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { getSessionsForActivity } from '#lib/api/history.remote.js';
	import DeleteSessionDialog from '#lib/components/daily/DeleteSessionDialog.svelte';
	import ModifySessionDrawer from '#lib/components/daily/ModifySessionDrawer.svelte';
	import type { DrawerActivity } from '#lib/components/stats/activity-drawers.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatPeriodLabel } from '#lib/stats/period.js';
	import { formatDuration } from '#lib/time/index.js';
	import type { ManualSessionDto } from '#lib/tracker/dtos.js';
	import { getLocalTimeZone, parseDate, type CalendarDate } from '@internationalized/date';
	import { LoaderCircle, RotateCcwClock } from '@lucide/svelte';
	import { changeSession, groupSessions, type SessionHistory } from './history.js';
	import TimelineEntry from './TimelineEntry.svelte';

	let { activity, jumpDate }: { activity: DrawerActivity; jumpDate?: CalendarDate } = $props();
	type Direction = 'initial' | 'older' | 'newer';
	const timeZone = getLocalTimeZone();
	let viewport: HTMLDivElement;
	let history = $state.raw<SessionHistory>({
		rows: [],
		totals: {},
		hasOlder: false,
		hasNewer: false
	});
	const days = $derived(groupSessions(history));
	let loading = $state<Direction | null>('initial');
	let failed = $state<Direction | null>(null);
	let action = $state.raw<{ type: 'modify' | 'delete'; session: ManualSessionDto } | null>(null);
	const canLoad = $derived(!loading && !failed && !action);
	let revision = 0;

	onMount(() => {
		void load('initial');
		return () => {
			revision++;
		};
	});

	async function load(direction: Direction) {
		const request = ++revision;
		loading = direction;
		failed = null;
		try {
			const edge = direction === 'newer' ? history.rows[0] : history.rows.at(-1);
			const query = getSessionsForActivity({
				activityId: activity.id,
				timeZone,
				position:
					direction === 'initial' || !edge
						? { direction: 'initial', before: jumpDate?.add({ days: 1 }).toDate(timeZone) }
						: { direction, cursor: { id: edge.id, startedAt: edge.startedAt } }
			});
			// Pages are snapshots. Reopening the drawer must reflect intervening edits and stops.
			await query.refresh();
			const page = await query;
			if (revision !== request) return;
			const anchor =
				direction === 'newer' ? viewport.querySelector<HTMLElement>('[data-session]') : null;
			const top = anchor?.getBoundingClientRect().top;
			if (direction === 'initial') {
				history = {
					rows: page.rows,
					totals: page.totals,
					hasOlder: page.more,
					hasNewer: !!jumpDate && page.rows.length > 0
				};
			} else {
				const prepend = direction === 'newer';
				history = {
					rows: prepend ? [...page.rows, ...history.rows] : [...history.rows, ...page.rows],
					totals: { ...history.totals, ...page.totals },
					hasNewer: prepend ? page.more : history.hasNewer,
					hasOlder: prepend ? history.hasOlder : page.more
				};
			}
			if (anchor && top !== undefined) {
				await tick();
				if (revision === request) viewport.scrollTop += anchor.getBoundingClientRect().top - top;
			}
		} catch {
			if (revision === request) failed = direction;
		} finally {
			if (revision === request) loading = null;
		}
	}

	function watchEdge(direction: 'older' | 'newer') {
		return (element: HTMLElement) => {
			const observer = new IntersectionObserver(
				([entry]) => {
					if (entry.isIntersecting && element.isConnected && canLoad) void load(direction);
				},
				{ root: viewport, rootMargin: '140px 0px' }
			);
			observer.observe(element);
			return () => observer.disconnect();
		};
	}

	function onActionOpenChange(open: boolean) {
		if (!open) action = null;
	}

	function applyChange(updated?: ManualSessionDto) {
		if (!action) return;
		// A pending page may still contain the old session or day total.
		revision++;
		loading = null;
		history = changeSession(history, action.session, updated);
		if (!history.rows.length) void load('initial');
	}
</script>

{#snippet spinner()}
	<div class="grid h-10 place-items-center text-muted-foreground" role="status">
		<LoaderCircle class="size-4 motion-safe:animate-spin" /><span class="sr-only">
			Loading sessions
		</span>
	</div>
{/snippet}

{#snippet retry(direction: Direction)}
	<div class="flex items-center justify-center gap-2 py-2">
		<p role="alert">Couldn’t load sessions.</p>
		<Button variant="outline" size="sm" onclick={() => load(direction)}>Retry</Button>
	</div>
{/snippet}

<div
	{@attach (node) => {
		viewport = node;
	}}
	data-vaul-no-drag
	class="min-h-0 flex-1 scroll-pt-12 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] [overflow-anchor:none]"
>
	{#if failed === 'newer'}
		{@render retry('newer')}
	{:else if history.hasNewer}
		{#if loading === 'newer'}
			{@render spinner()}
		{:else}
			<div {@attach canLoad && watchEdge('newer')} class="h-10"></div>
		{/if}
	{/if}
	{#each days as day (day.key)}
		<section class="pb-3">
			<h3
				class="sticky top-0 z-10 mb-1 flex items-center justify-between gap-3 border-b bg-popover py-2.5 font-semibold"
			>
				<time datetime={day.key}>{formatPeriodLabel(parseDate(day.key), 'day')}</time>
				<span class="shrink-0 text-sm tabular-nums">{formatDuration(day.duration)}</span>
			</h3>
			<ol>
				{#each day.sessions as session (session.id)}
					<TimelineEntry
						{session}
						onmodify={() => (action = { type: 'modify', session })}
						ondelete={() => (action = { type: 'delete', session })}
					/>
				{/each}
			</ol>
		</section>
	{/each}
	{#if failed && failed !== 'newer'}
		{@render retry(failed)}
	{:else if loading === 'initial' || loading === 'older'}
		{@render spinner()}
	{:else if !history.rows.length}
		<div class="flex h-full flex-col items-center justify-center gap-2 pb-12 text-center">
			<RotateCcwClock class="size-7 text-muted-foreground" />
			{#if jumpDate}
				<p class="font-medium">No sessions on or before this date</p>
			{:else}
				<p class="font-medium">No sessions yet</p>
				<p class="text-muted-foreground">Completed sessions for this activity will appear here.</p>
			{/if}
		</div>
	{:else if !history.hasOlder}
		<p class="py-3 text-center text-xs text-muted-foreground">Beginning of history</p>
	{:else if canLoad}
		<div {@attach watchEdge('older')} class="h-1"></div>
	{/if}
</div>

{#if action}
	{const session = $derived({ ...action.session, activity })}
	{#if action.type === 'modify'}
		<ModifySessionDrawer
			open
			{session}
			onOpenChange={onActionOpenChange}
			onSessionUpdated={applyChange}
		/>
	{:else}
		<DeleteSessionDialog
			open
			{session}
			onOpenChange={onActionOpenChange}
			onSessionDeleted={applyChange}
		/>
	{/if}
{/if}
