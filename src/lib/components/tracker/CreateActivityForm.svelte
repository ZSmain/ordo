<script lang="ts" module>
	export interface ActivityFormValue {
		name: string;
		icon: string;
		dailyGoal: number | undefined;
		weeklyGoal: number | undefined;
		monthlyGoal: number | undefined;
	}
</script>

<script lang="ts">
	import { IconPicker } from '#lib/components/icon-picker/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { ToggleGroup, ToggleGroupItem } from '#lib/components/ui/toggle-group/index.js';

	import { categoriesCollection } from '#lib/db/collections.js';
	import { useLiveQuery } from '@tanstack/svelte-db';

	interface Props {
		form: ActivityFormValue;
		selectedCategoryIds: string[];
	}

	let { form, selectedCategoryIds = $bindable() }: Props = $props();

	const categoriesLiveQuery = useLiveQuery((q) =>
		q.from({ category: categoriesCollection }).orderBy(({ category }) => category.name, 'asc')
	);
	const assignableCategories = $derived.by(() =>
		(categoriesLiveQuery.data ?? []).filter((category) => category.id !== 0)
	);
</script>

<div class="space-y-4 p-4 pb-0">
	<div class="space-y-2">
		<Label for="activity-name">Name</Label>
		<Input id="activity-name" bind:value={form.name} placeholder="Reading" class="w-full" />
	</div>

	<div class="space-y-2">
		<Label for="activity-category">Categories</Label>
		{#if assignableCategories.length}
			<p class="text-xs text-muted-foreground">
				Select at least one. You can select more than one.
			</p>
			<ToggleGroup
				type="multiple"
				bind:value={selectedCategoryIds}
				aria-label="Categories"
				spacing={2}
				class="flex w-full flex-row flex-wrap gap-2 rounded-none"
			>
				{#each assignableCategories as category (category.id)}
					<ToggleGroupItem
						value={String(category.id)}
						aria-label={`Toggle ${category.name}`}
						class="h-auto rounded-md border-0 bg-secondary px-3 py-1.5 text-sm font-normal shadow-none transition-colors duration-150 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
					>
						<div class="flex items-center gap-1.5">
							<span class="text-sm">{category.icon}</span>
							<span class="text-nowrap">{category.name}</span>
						</div>
					</ToggleGroupItem>
				{/each}
			</ToggleGroup>
		{:else}
			<p class="text-xs text-muted-foreground">
				No categories yet. Create one with the Category button above.
			</p>
		{/if}
	</div>

	<div class="space-y-2">
		<Label>Icon</Label>
		<IconPicker value={form.icon} onSelect={(emoji) => (form.icon = emoji)} />
	</div>

	<div class="space-y-2">
		<Label>Time goals (optional)</Label>
		<p class="text-xs text-muted-foreground">Enter in minutes. Goals take effect tomorrow.</p>
		<div class="grid grid-cols-3 gap-2">
			<div class="space-y-1">
				<Label for="daily-goal" class="text-xs">Daily</Label>
				<Input
					id="daily-goal"
					bind:value={form.dailyGoal}
					placeholder="60"
					class="text-sm"
					min="1"
				/>
			</div>
			<div class="space-y-1">
				<Label for="weekly-goal" class="text-xs">Weekly</Label>
				<Input
					id="weekly-goal"
					bind:value={form.weeklyGoal}
					placeholder="420"
					class="text-sm"
					min="1"
				/>
			</div>
			<div class="space-y-1">
				<Label for="monthly-goal" class="text-xs">Monthly</Label>
				<Input
					id="monthly-goal"
					bind:value={form.monthlyGoal}
					placeholder="1800"
					class="text-sm"
					min="1"
				/>
			</div>
		</div>
	</div>
</div>
