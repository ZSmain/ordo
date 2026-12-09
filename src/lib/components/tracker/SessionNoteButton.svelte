<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { timerStore } from '#lib/stores/index.js';
	import { NotebookPen, PencilLine } from '@lucide/svelte';

	interface Props {
		onAddNote: () => void;
	}

	let { onAddNote }: Props = $props();

	const timerState = $derived(timerStore.current);
	const hasNote = $derived((timerState.notes ?? '').trim().length > 0);
</script>

{#if timerState.isActive}
	<Button
		variant={hasNote ? 'secondary' : 'default'}
		size="lg"
		class="relative h-14 w-14 rounded-2xl shadow-lg"
		onclick={onAddNote}
		aria-label={hasNote ? 'Edit note' : 'Add note'}
	>
		{#if hasNote}
			<PencilLine />
		{:else}
			<NotebookPen />
		{/if}
		{#if hasNote}
			<span
				class="absolute top-1 right-1 size-3 rounded-full bg-primary ring-2 ring-background"
				aria-hidden="true"
			></span>
		{/if}
	</Button>
{/if}
