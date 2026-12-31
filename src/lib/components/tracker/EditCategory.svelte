<script lang="ts">
	import { categoriesCollection } from '#lib/db/collections.js';
	import { IconPicker } from '#lib/components/icon-picker/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		Drawer,
		DrawerClose,
		DrawerContent,
		DrawerDescription,
		DrawerFooter,
		DrawerHeader,
		DrawerTitle
	} from '#lib/components/ui/drawer/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { CATEGORY_COLORS, DEFAULT_CATEGORY_COLOR } from '#lib/constants/category-colors.js';
	import type { CategoryDto } from '#lib/tracker/dtos.js';
	import { toast } from 'svelte-sonner';

	interface Props {
		open: boolean;
		category: CategoryDto | null;
		onOpenChange?: (open: boolean) => void;
		onCategoryUpdated?: () => void;
	}

	let { open = $bindable(), category, onOpenChange, onCategoryUpdated }: Props = $props();

	let categoryForm = $state({
		name: '',
		color: DEFAULT_CATEGORY_COLOR,
		icon: '📁'
	});

	let isPending = $state(false);

	const colors = CATEGORY_COLORS;

	$effect(() => {
		if (category) {
			categoryForm.name = category.name;
			categoryForm.color = category.color;
			categoryForm.icon = category.icon;
		}
	});

	async function handleUpdateCategory() {
		if (!categoryForm.name.trim() || !category || isPending) return;

		isPending = true;
		try {
			const transaction = categoriesCollection.update(category.id, (draft) => {
				draft.name = categoryForm.name.trim();
				draft.color = categoryForm.color;
				draft.icon = categoryForm.icon;
			});
			await transaction.when('settled');

			open = false;
			onOpenChange?.(false);

			onCategoryUpdated?.();
		} catch (error) {
			console.error('Failed to update category:', error);
			toast.error('Failed to update category. Please try again.');
		} finally {
			isPending = false;
		}
	}

	function resetForm() {
		if (category) {
			categoryForm.name = category.name;
			categoryForm.color = category.color;
			categoryForm.icon = category.icon;
		}
	}

	function handleOpenChange(newOpen: boolean) {
		open = newOpen;
		onOpenChange?.(newOpen);
		if (!newOpen) {
			resetForm();
		}
	}
</script>

<Drawer {open} onOpenChange={handleOpenChange}>
	<DrawerContent>
		<div class="mx-auto w-full max-w-sm">
			<DrawerHeader>
				<DrawerTitle>Edit Category</DrawerTitle>
				<DrawerDescription>Update the category details</DrawerDescription>
			</DrawerHeader>

			<div class="space-y-5 p-4 pb-0">
				<div class="space-y-2">
					<Label for="category-name">Name & Icon</Label>
					<div class="flex items-center gap-2">
						<Input
							id="category-name"
							bind:value={categoryForm.name}
							placeholder="Enter category name"
							class="flex-1"
						/>
						<IconPicker
							value={categoryForm.icon}
							onSelect={(emoji) => (categoryForm.icon = emoji)}
						/>
					</div>
				</div>

				<div class="space-y-2">
					<Label>Color</Label>
					<div class="flex flex-wrap gap-2">
						{#each colors as color (color.hex)}
							<Button
								variant="ghost"
								size="icon"
								class="h-8 w-8 rounded-full border-2 p-0 transition-colors {categoryForm.color ===
								color.hex
									? 'border-foreground ring-2 ring-foreground/20'
									: 'border-transparent'}"
								style="background-color: {color.hex}"
								onclick={() => (categoryForm.color = color.hex)}
								aria-label="Select {color.name} color"
							></Button>
						{/each}
					</div>
				</div>
			</div>

			<DrawerFooter>
				<div class="flex gap-2">
					<DrawerClose class="flex-1">
						<Button variant="outline" class="w-full" disabled={isPending}>Cancel</Button>
					</DrawerClose>
					<Button
						onclick={handleUpdateCategory}
						disabled={!categoryForm.name.trim() || isPending}
						class="flex-1"
					>
						{isPending ? 'Updating...' : 'Update'}
					</Button>
				</div>
			</DrawerFooter>
		</div>
	</DrawerContent>
</Drawer>
