<script lang="ts" module>
	export interface CategoryFormValue {
		name: string;
		color: string;
		icon: string;
	}
</script>

<script lang="ts">
	import { IconPicker } from '#lib/components/icon-picker/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { CATEGORY_COLORS } from '#lib/constants/category-colors.js';

	interface Props {
		form: CategoryFormValue;
	}

	let { form }: Props = $props();
</script>

<div class="space-y-4 p-4 pb-0">
	<div class="space-y-2">
		<Label for="category-name">Name</Label>
		<Input id="category-name" bind:value={form.name} placeholder="Work" class="w-full" />
	</div>

	<div class="space-y-2">
		<Label>Color</Label>
		<div class="flex flex-wrap gap-2">
			{#each CATEGORY_COLORS as color (color.hex)}
				<Button
					variant="ghost"
					size="icon"
					class="h-8 w-8 rounded-full border-2 p-0 transition-all {form.color === color.hex
						? 'border-foreground'
						: 'border-muted'}"
					style="background-color: {color.hex}"
					onclick={() => (form.color = color.hex)}
					aria-label="Select {color.name} color"
				></Button>
			{/each}
		</div>
	</div>

	<div class="space-y-2">
		<Label>Icon</Label>
		<IconPicker value={form.icon} onSelect={(emoji) => (form.icon = emoji)} />
	</div>
</div>
