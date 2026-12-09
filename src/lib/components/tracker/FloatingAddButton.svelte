<script lang="ts">
	import SessionNoteButton from '#lib/components/tracker/SessionNoteButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Plus } from '@lucide/svelte';

	interface Props {
		onAdd: () => void;
		onAddNote: () => void;
	}

	let { onAdd, onAddNote }: Props = $props();
</script>

<div
	class="pointer-events-none absolute inset-e-6 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-50"
>
	<div class="pointer-events-auto flex flex-col items-end gap-3">
		<SessionNoteButton {onAddNote} />

		<Button
			size="lg"
			class="h-14 w-14 rounded-2xl shadow-lg"
			onclick={onAdd}
			aria-label="Create activity or category"
		>
			<Plus class="h-6 w-6" />
		</Button>
	</div>
</div>
