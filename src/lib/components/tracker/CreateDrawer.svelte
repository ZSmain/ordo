<script lang="ts" module>
	export type CreateTab = 'activity' | 'category';
</script>

<script lang="ts">
	import CreateActivityForm, {
		type ActivityFormValue
	} from '#lib/components/tracker/CreateActivityForm.svelte';
	import CreateCategoryForm, {
		type CategoryFormValue
	} from '#lib/components/tracker/CreateCategoryForm.svelte';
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
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
	import { DEFAULT_CATEGORY_COLOR } from '#lib/constants/category-colors.js';
	import { DEFAULT_ACTIVITY_EMOJI, DEFAULT_CATEGORY_EMOJI } from '#lib/constants/emojis.js';
	import { LayoutGrid, Plus } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';

	import { createActivityAction } from '#lib/db/actions.js';
	import { categoriesCollection, tempId } from '#lib/db/collections.js';

	interface Props {
		open: boolean;
		tab: CreateTab;
	}

	let { open = $bindable(), tab = $bindable() }: Props = $props();

	const isActivity = $derived(tab === 'activity');

	function defaultActivityForm(): ActivityFormValue {
		return {
			name: '',
			icon: DEFAULT_ACTIVITY_EMOJI,
			dailyGoal: undefined,
			weeklyGoal: undefined,
			monthlyGoal: undefined
		};
	}

	function defaultCategoryForm(): CategoryFormValue {
		return {
			name: '',
			color: DEFAULT_CATEGORY_COLOR,
			icon: DEFAULT_CATEGORY_EMOJI
		};
	}

	let activityForm = $state<ActivityFormValue>(defaultActivityForm());
	let categoryForm = $state<CategoryFormValue>(defaultCategoryForm());
	let selectedCategoryIds = $state<string[]>([]);
	let isPending = $state(false);

	function resetForms() {
		activityForm = defaultActivityForm();
		categoryForm = defaultCategoryForm();
		selectedCategoryIds = [];
	}

	async function submit(label: CreateTab, create: () => Promise<unknown>) {
		isPending = true;
		try {
			await create();

			resetForms();
			open = false;
		} catch (error) {
			console.error(`Failed to create ${label}:`, error);
			toast.error(`Unable to create ${label}. Try again.`);
		} finally {
			isPending = false;
		}
	}

	async function handleCreateActivity() {
		if (!activityForm.name.trim() || selectedCategoryIds.length === 0 || isPending) return;

		await submit('activity', async () => {
			const transaction = createActivityAction({
				name: activityForm.name.trim(),
				icon: activityForm.icon,
				...(activityForm.dailyGoal && { dailyGoal: activityForm.dailyGoal }),
				...(activityForm.weeklyGoal && { weeklyGoal: activityForm.weeklyGoal }),
				...(activityForm.monthlyGoal && { monthlyGoal: activityForm.monthlyGoal }),
				categoryIds: selectedCategoryIds.map(Number)
			});
			await transaction.when('settled');
		});
	}

	async function handleCreateCategory() {
		if (!categoryForm.name.trim() || isPending) return;

		await submit('category', async () => {
			const transaction = categoriesCollection.insert({
				id: tempId(),
				name: categoryForm.name.trim(),
				color: categoryForm.color,
				icon: categoryForm.icon
			});
			await transaction.when('settled');
		});
	}

	function handleOpenChange(newOpen: boolean) {
		open = newOpen;
		if (!newOpen) {
			resetForms();
		}
	}

	const segmentClass = (active: boolean) =>
		`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium whitespace-nowrap transition-all focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 ${
			active
				? 'bg-background text-foreground shadow-sm'
				: 'text-muted-foreground hover:text-foreground'
		}`;
</script>

<Drawer {open} onOpenChange={handleOpenChange}>
	<DrawerContent class="drawer-expanded">
		<div class="mx-auto flex min-h-0 w-full max-w-sm flex-1 flex-col overflow-hidden">
			<DrawerHeader class="shrink-0">
				<DrawerTitle>Create {isActivity ? 'Activity' : 'Category'}</DrawerTitle>
				<DrawerDescription>
					{isActivity ? 'Something you track time on' : 'A group for related activities'}
				</DrawerDescription>
			</DrawerHeader>

			<div class="shrink-0 px-4">
				<div role="group" aria-label="What to create" class="flex rounded-lg bg-muted p-0.75">
					<button
						type="button"
						class={segmentClass(isActivity)}
						aria-pressed={isActivity}
						disabled={isPending}
						onclick={() => (tab = 'activity')}
					>
						<Plus class="size-4" />
						Activity
					</button>
					<button
						type="button"
						class={segmentClass(!isActivity)}
						aria-pressed={!isActivity}
						disabled={isPending}
						onclick={() => (tab = 'category')}
					>
						<LayoutGrid class="size-4" />
						Category
					</button>
				</div>
			</div>

			<ScrollArea class="min-h-0 flex-1">
				<div hidden={!isActivity}>
					<CreateActivityForm form={activityForm} bind:selectedCategoryIds />
				</div>
				<div hidden={isActivity}>
					<CreateCategoryForm form={categoryForm} />
				</div>
			</ScrollArea>

			<DrawerFooter class="shrink-0">
				<div class="flex gap-2">
					<DrawerClose class="flex-1">
						<Button variant="outline" class="w-full" disabled={isPending}>Cancel</Button>
					</DrawerClose>
					<Button
						onclick={isActivity ? handleCreateActivity : handleCreateCategory}
						disabled={(isActivity
							? !activityForm.name.trim() || selectedCategoryIds.length === 0
							: !categoryForm.name.trim()) || isPending}
						class="flex-1"
					>
						{isPending
							? isActivity
								? 'Creating activity...'
								: 'Creating category...'
							: isActivity
								? 'Create Activity'
								: 'Create Category'}
					</Button>
				</div>
			</DrawerFooter>
		</div>
	</DrawerContent>
</Drawer>
