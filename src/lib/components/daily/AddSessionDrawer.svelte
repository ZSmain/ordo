<script lang="ts">
	import * as Drawer from '#lib/components/ui/drawer/index.js';
	import type { CalendarDate } from '@internationalized/date';
	import SessionEditor from './SessionEditor.svelte';

	interface Props {
		open: boolean;
		selectedDate: CalendarDate;
	}

	let { open = $bindable(), selectedDate }: Props = $props();
</script>

<Drawer.Root bind:open>
	{#if open}
		<Drawer.Content class="drawer-expanded">
			<SessionEditor {selectedDate} onClose={() => (open = false)} />
		</Drawer.Content>
	{/if}
</Drawer.Root>
