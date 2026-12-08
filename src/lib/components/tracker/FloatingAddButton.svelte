<script lang="ts">
	import {
		CreateActivity,
		CreateCategory,
		SessionNoteButton
	} from '#lib/components/tracker/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { LayoutGrid, Plus } from '@lucide/svelte';

	let isExpanded = $state(false);
	let showCategoryForm = $state(false);
	let showActivityForm = $state(false);

	function toggleExpanded() {
		isExpanded = !isExpanded;
	}

	function handleOutsideClick(event: PointerEvent) {
		if (!isExpanded) return;
		const target = event.target;
		if (
			target instanceof Element &&
			target.closest('[data-floating-menu], [data-floating-toggle]')
		) {
			return;
		}
		isExpanded = false;
	}

	function openCategoryForm() {
		showCategoryForm = true;
		isExpanded = false;
	}

	function openActivityForm() {
		showActivityForm = true;
		isExpanded = false;
	}
</script>

<svelte:window onpointerdown={handleOutsideClick} />

<div
	class="pointer-events-none absolute inset-e-6 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-50"
>
	<div class="pointer-events-auto flex flex-col items-end gap-3">
		{#if isExpanded}
			<div
				data-floating-menu
				class="flex animate-in flex-col gap-2 duration-200 slide-in-from-bottom-2"
			>
				<Button
					variant="secondary"
					size="sm"
					class="whitespace-nowrap shadow-md"
					onclick={openCategoryForm}
				>
					<LayoutGrid />
					Create Category
				</Button>
				<Button
					variant="secondary"
					size="sm"
					class="whitespace-nowrap shadow-md"
					onclick={openActivityForm}
				>
					<Plus />
					Create Activity
				</Button>
			</div>
		{/if}

		<SessionNoteButton />

		<Button
			size="lg"
			data-floating-toggle
			class="h-14 w-14 rounded-2xl shadow-lg"
			onclick={toggleExpanded}
			aria-label={isExpanded ? 'Close menu' : 'Add new category or activity'}
			aria-expanded={isExpanded}
		>
			<svg
				class="transition-transform duration-200 ease-out {isExpanded ? 'rotate-45' : ''}"
				xmlns="http://www.w3.org/2000/svg"
				width="24"
				height="24"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M5 12h14" />
				<path d="M12 5v14" />
			</svg>
		</Button>
	</div>
</div>

<CreateCategory bind:open={showCategoryForm} />

<CreateActivity bind:open={showActivityForm} />
