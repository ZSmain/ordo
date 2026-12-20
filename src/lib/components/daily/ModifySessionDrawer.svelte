<script lang="ts">
	import * as Drawer from '#lib/components/ui/drawer/index.js';
	import type { ManualSessionDto, SessionDetailsDto } from '#lib/tracker/dtos.js';
	import SessionEditor from './SessionEditor.svelte';

	interface Props {
		open: boolean;
		session: SessionDetailsDto;
		onOpenChange: (open: boolean) => void;
		onSessionUpdated?: (updated: ManualSessionDto) => void;
	}

	let { open, session, onOpenChange, onSessionUpdated }: Props = $props();
</script>

<Drawer.Root {open} {onOpenChange}>
	{#if open}
		<Drawer.Content class="drawer-expanded">
			<SessionEditor {session} {onSessionUpdated} onClose={() => onOpenChange(false)} />
		</Drawer.Content>
	{/if}
</Drawer.Root>
