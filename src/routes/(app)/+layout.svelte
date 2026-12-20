<script lang="ts">
	import ActivitySessionsDrawer from '#lib/components/sessions/ActivitySessionsDrawer.svelte';
	import {
		setActivityDrawers,
		type DrawerActivity
	} from '#lib/components/stats/activity-drawers.js';
	import ActivityStatisticsDrawer from '#lib/components/stats/ActivityStatisticsDrawer.svelte';
	import { Toaster } from '#lib/components/ui/sonner/index.js';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Calendar, ChartColumn, Settings, Timer } from '@lucide/svelte';

	let { children } = $props();

	let statisticsActivity = $state.raw<DrawerActivity | null>(null);
	let sessionsActivity = $state.raw<DrawerActivity | null>(null);
	let statisticsOpen = $state(false);
	let sessionsOpen = $state(false);

	setActivityDrawers({
		openStatistics({ id, name, icon }) {
			statisticsActivity = { id, name, icon };
			statisticsOpen = true;
		},
		openSessions({ id, name, icon }) {
			sessionsActivity = { id, name, icon };
			sessionsOpen = true;
		}
	});

	// Settings is last: the rail pins it to the bottom, the sidebar and mobile nav list all four.
	const links = [
		{ href: resolve('/(app)'), icon: Timer, label: 'Timer', path: '/' },
		{ href: resolve('daily'), icon: Calendar, label: 'Daily', path: '/daily' },
		{ href: resolve('stats'), icon: ChartColumn, label: 'Stats', path: '/stats' },
		{ href: resolve('settings'), icon: Settings, label: 'Settings', path: '/settings' }
	];
</script>

<div class="flex h-dvh flex-col overflow-hidden bg-muted md:flex-row dark:bg-background">
	<Toaster position="top-right" />

	<!-- Navigation Rail (Mid screens) -->
	<nav
		class="hidden h-full w-18 shrink-0 flex-col items-center justify-between border-e border-border bg-card py-6 md:flex lg:hidden"
	>
		<div class="flex flex-col items-center gap-6">
			<img src="/android-chrome-192x192.png" alt="Ordo" class="h-10 w-10 rounded-xl object-cover" />

			<div class="flex flex-col items-center gap-3">
				{#each links.slice(0, -1) as { href, icon: Icon, label, path } (path)}
					{const active = $derived(page.url.pathname === path)}
					<a
						{href}
						class={[
							'flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-xl transition-colors',
							active
								? 'bg-primary/10 font-semibold text-primary'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground'
						]}
						aria-current={active ? 'page' : undefined}
						title={label}
					>
						<Icon class="h-5 w-5" />
						<span class="text-[10px] font-medium">{label}</span>
					</a>
				{/each}
			</div>
		</div>

		<div class="flex flex-col items-center gap-4">
			{#each links.slice(-1) as { href, icon: Icon, label, path } (path)}
				{const active = $derived(page.url.pathname === path)}
				<a
					{href}
					class={[
						'flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-xl transition-colors',
						active
							? 'bg-primary/10 font-semibold text-primary'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'
					]}
					aria-current={active ? 'page' : undefined}
					title={label}
				>
					<Icon class="h-5 w-5" />
					<span class="text-[10px] font-medium">{label}</span>
				</a>
			{/each}
		</div>
	</nav>

	<!-- Sidebar Navigation (Desktop) -->
	<nav
		class="hidden h-full w-64 shrink-0 flex-col justify-between border-e border-border bg-card p-6 lg:flex"
	>
		<div class="flex flex-col gap-8">
			<div class="flex items-center gap-2.5 px-2">
				<img
					src="/android-chrome-192x192.png"
					alt=""
					class="h-9 w-9 shrink-0 rounded-lg object-cover"
				/>
				<span class="font-heading text-lg font-bold tracking-tight text-foreground">Ordo</span>
			</div>

			<div class="space-y-1.5">
				{#each links as { href, icon: Icon, label, path } (path)}
					{const active = $derived(page.url.pathname === path)}
					<a
						{href}
						class={[
							'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
							active
								? 'bg-primary/10 font-semibold text-primary'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground'
						]}
						aria-current={active ? 'page' : undefined}
					>
						<Icon class="h-5 w-5" />
						<span>{label}</span>
					</a>
				{/each}
			</div>
		</div>
	</nav>

	<!-- Main content area with proper scrolling -->
	<main class="h-full flex-1 overflow-y-auto">
		<div class="relative mx-auto flex h-full w-full max-w-5xl flex-col">
			{@render children?.()}
		</div>
	</main>

	<!-- Bottom Navigation - Fixed (Mobile only) -->
	<nav class="shrink-0 border-t border-border bg-card md:hidden">
		<div
			class="flex items-center justify-around px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
		>
			{#each links as { href, icon: Icon, label, path } (path)}
				{const active = $derived(page.url.pathname === path)}
				<a
					{href}
					class={[
						'flex flex-col items-center gap-1 transition-colors',
						active ? 'text-primary' : 'text-muted-foreground'
					]}
					aria-current={active ? 'page' : undefined}
				>
					<Icon class="h-6 w-6" />
					<span class="text-xs font-medium">{label}</span>
				</a>
			{/each}
		</div>
	</nav>
</div>

{#if statisticsActivity}
	{#key statisticsActivity.id}
		<ActivityStatisticsDrawer bind:open={statisticsOpen} activity={statisticsActivity} />
	{/key}
{/if}
{#if sessionsActivity}
	<!-- Each opening gets a fresh portal above any already-mounted Statistics drawer. -->
	{#key sessionsActivity}
		<ActivitySessionsDrawer bind:open={sessionsOpen} activity={sessionsActivity} />
	{/key}
{/if}
