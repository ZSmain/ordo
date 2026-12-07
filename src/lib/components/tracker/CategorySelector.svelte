<script lang="ts">
	import { deleteCategory } from '#lib/api/data.remote.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardContent } from '#lib/components/ui/card/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { ToggleGroup, ToggleGroupItem } from '#lib/components/ui/toggle-group/index.js';
	import type { CategoryDto } from '#lib/tracker/dtos.js';
	import { PencilLine, Trash2, X } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import EditCategory from './EditCategory.svelte';

	interface Props {
		categories: CategoryDto[];
		selectedCategoryIds: string[];
		filterMode?: 'AND' | 'OR';
		onFilterModeChange?: (mode: 'AND' | 'OR') => void;
		onClearSelection?: () => void;
		loading?: boolean;
		error?: App.Error | null;
		onSelectedCategoryIdsChange?: (categoryIds: string[]) => void;
	}

	let {
		categories,
		selectedCategoryIds = $bindable([]),
		filterMode = 'OR',
		onFilterModeChange,
		onClearSelection,
		loading = false,
		error = null,
		onSelectedCategoryIdsChange
	}: Props = $props();

	let editCategoryOpen = $state(false);
	let categoryToEdit = $state<CategoryDto | null>(null);
	let deleteDialogOpen = $state(false);
	let categoryToDelete = $state<CategoryDto | null>(null);
	let isDeleting = $state(false);

	function handleSelectedCategoryIdsChange(categoryIds: string[]) {
		onSelectedCategoryIdsChange?.(categoryIds);
	}

	function handleClearSelection() {
		onClearSelection?.();
	}

	function handleModifyCategory(category: CategoryDto) {
		categoryToEdit = category;
		editCategoryOpen = true;
	}

	function handleDeleteCategory(category: CategoryDto) {
		categoryToDelete = category;
		deleteDialogOpen = true;
	}

	async function confirmDeleteCategory() {
		if (!categoryToDelete || isDeleting) return;

		isDeleting = true;
		const categoryName = categoryToDelete.name;

		try {
			await deleteCategory({ id: categoryToDelete.id });

			toast.success(`"${categoryName}" deleted`);
			deleteDialogOpen = false;
			categoryToDelete = null;
		} catch (error) {
			console.error('Failed to delete category:', error);
			toast.error('Failed to delete category. Please try again.');
		} finally {
			isDeleting = false;
		}
	}

	function handleCategoryUpdated() {
		editCategoryOpen = false;
		categoryToEdit = null;
	}

	const hasCategories = $derived((categories?.length ?? 0) > 0);
	const showFilterControls = $derived(selectedCategoryIds.length > 0 && hasCategories);
</script>

<div class="space-y-2 px-1">
	{#if error}
		<div class="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-center">
			<p class="text-sm font-medium text-foreground">Failed to load categories</p>
			<p class="mt-1 text-xs text-muted-foreground">Please try refreshing the page</p>
		</div>
	{:else if loading}
		<Card class="py-4 shadow-none">
			<CardContent class="px-4">
				<div class="space-y-4">
					<Skeleton class="h-5 w-24" />
					<div class="flex flex-wrap gap-2">
						{#each Array.from({ length: 4 }, (_, index) => index) as index (index)}
							<Skeleton class="h-8 w-20 rounded-full" />
						{/each}
					</div>
				</div>
			</CardContent>
		</Card>
	{:else if !hasCategories}
		<div class="mt-4 text-center text-xs text-muted-foreground">No categories yet</div>
	{:else}
		<Card class="py-4 shadow-none">
			<CardContent class="px-4">
				<form>
					<Field.Group>
						<Field.Set class="gap-0">
							<div class="mb-4 flex items-center justify-between gap-3">
								<Field.Legend class="mb-0">Categories</Field.Legend>
								{#if showFilterControls}
									<div class="flex flex-wrap items-center justify-end gap-2">
										{#if selectedCategoryIds.length > 1}
											<div class="flex items-center gap-2">
												<Label for="filter-mode" class="text-xs text-muted-foreground">
													Match all
												</Label>
												<Switch
													id="filter-mode"
													checked={filterMode === 'AND'}
													onCheckedChange={(checked) =>
														onFilterModeChange?.(checked ? 'AND' : 'OR')}
												/>
											</div>
										{/if}
										<Button
											variant="ghost"
											size="sm"
											class="h-7 rounded-full px-2 text-xs text-muted-foreground hover:text-foreground"
											onclick={handleClearSelection}
											aria-label="Clear selected categories"
										>
											<X class="size-3.5" />
											Clear
										</Button>
									</div>
								{/if}
							</div>

							<div id="categories-grid">
								<div>
									{#if hasCategories}
										{#snippet categoryToggle(category: CategoryDto)}
											<ToggleGroupItem
												value={String(category.id)}
												class="h-auto max-w-full rounded-md border-0 bg-secondary px-3 py-1.5 text-sm font-normal whitespace-normal shadow-none transition-colors duration-150 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
											>
												<div class="flex min-w-0 items-center gap-1.5">
													<span class="shrink-0 text-sm">{category.icon}</span>
													<span class="max-w-full min-w-0 wrap-break-word">
														{category.name}
													</span>
												</div>
											</ToggleGroupItem>
										{/snippet}
										<ToggleGroup
											type="multiple"
											value={selectedCategoryIds}
											onValueChange={handleSelectedCategoryIdsChange}
											aria-label="Categories"
											spacing={2}
											class="flex w-full flex-row flex-wrap gap-2 rounded-none"
										>
											{#each categories as category, index (category.id + '-' + index)}
												{#if category.id === 0}
													{@render categoryToggle(category)}
												{:else}
													<ContextMenu.Root>
														<ContextMenu.Trigger>
															{@render categoryToggle(category)}
														</ContextMenu.Trigger>
														<ContextMenu.Content>
															<ContextMenu.Item onSelect={() => handleModifyCategory(category)}>
																<PencilLine />
																Modify
															</ContextMenu.Item>
															<ContextMenu.Separator />
															<ContextMenu.Item
																onSelect={() => handleDeleteCategory(category)}
																class="text-destructive focus:text-destructive"
															>
																<Trash2 />
																Delete
															</ContextMenu.Item>
														</ContextMenu.Content>
													</ContextMenu.Root>
												{/if}
											{/each}
										</ToggleGroup>
									{:else}
										<p class="text-xs text-muted-foreground">No categories yet</p>
									{/if}
								</div>
							</div>
						</Field.Set>
					</Field.Group>
				</form>
			</CardContent>
		</Card>
	{/if}
</div>

<EditCategory
	bind:open={editCategoryOpen}
	category={categoryToEdit}
	onCategoryUpdated={handleCategoryUpdated}
/>

<Dialog.Root bind:open={deleteDialogOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Delete Category</Dialog.Title>
			<Dialog.Description>
				Are you sure you want to delete "{categoryToDelete?.name}"? Activities that only belong to
				this category will be kept and shown under Uncategorized. Time sessions are not deleted.
				This action cannot be undone.
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteDialogOpen = false)} disabled={isDeleting}>
				Cancel
			</Button>
			<Button variant="destructive" onclick={confirmDeleteCategory} disabled={isDeleting}>
				{isDeleting ? 'Deleting...' : 'Delete'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
