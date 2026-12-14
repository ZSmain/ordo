<script lang="ts">
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import { ChartBar, RotateCcwClock } from '@lucide/svelte';
	import { getActivityDrawers, type DrawerActivity } from './activity-drawers.js';

	let { activity }: { activity: DrawerActivity } = $props();
	const { openStatistics, openSessions } = getActivityDrawers();
</script>

<ContextMenu.Item onSelect={() => openStatistics(activity)}>
	<ChartBar aria-hidden="true" /> Statistics
</ContextMenu.Item>
<ContextMenu.Item onSelect={() => openSessions(activity)}>
	<RotateCcwClock aria-hidden="true" /> Sessions
</ContextMenu.Item>
