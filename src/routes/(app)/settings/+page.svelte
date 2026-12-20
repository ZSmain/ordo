<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { exportSessionsCsv, importSessionsCsv } from '#lib/api/csv.remote.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import ModeToggle from '#lib/components/ui/ModeToggle.svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { Download, LogOut, Trash, TriangleAlert, Upload, User } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import type { PageData } from './$types';

	type SettingsFormData = {
		action?: 'signOut' | 'deleteAccount';
		message?: string;
	};

	let { data, form }: { data: PageData; form: SettingsFormData | null } = $props();

	let isDeleteDialogOpen = $state(false);
	let isExporting = $state(false);
	let isImporting = $state(false);
	let importInput: HTMLInputElement | null = null;

	function setImportInput(node: HTMLInputElement) {
		importInput = node;
		return () => {
			importInput = null;
		};
	}

	function closeDeleteDialog() {
		isDeleteDialogOpen = false;
	}

	function downloadCsv(filename: string, csv: string) {
		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		URL.revokeObjectURL(url);
	}

	async function handleExport() {
		if (isExporting) return;
		isExporting = true;
		try {
			const result = await exportSessionsCsv();
			downloadCsv(result.filename, result.csv);
			toast.success('Export ready');
		} catch (error) {
			console.error('Failed to export CSV:', error);
			toast.error('Failed to export CSV. Please try again.');
		} finally {
			isExporting = false;
		}
	}

	function openImportPicker() {
		importInput?.click();
	}

	async function handleImport(event: Event) {
		const target = event.currentTarget as HTMLInputElement;
		const file = target.files?.[0];
		target.value = '';
		if (!file || isImporting) return;

		isImporting = true;
		try {
			const csv = await file.text();
			const result = await importSessionsCsv({ csv });
			toast.success(
				`Imported ${result.imported} session${result.imported === 1 ? '' : 's'}${result.skipped ? `, skipped ${result.skipped}` : ''}`
			);
		} catch (error) {
			console.error('Failed to import CSV:', error);
			toast.error(
				error instanceof Error ? error.message : 'Failed to import CSV. Please try again.'
			);
		} finally {
			isImporting = false;
		}
	}
</script>

<svelte:head>
	<title>Ordo - Settings</title>
</svelte:head>

<div class="p-4">
	<div class="space-y-6">
		<div>
			<h1 class="text-2xl font-bold text-foreground">Settings</h1>
			<p class="text-sm text-muted-foreground">Manage your account and preferences</p>
		</div>

		{#if data.user}
			<div class="rounded-lg border border-border p-4">
				<div class="flex items-center gap-4">
					<div
						class="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-medium text-primary-foreground"
					>
						<User class="h-6 w-6" />
					</div>
					<div>
						<h2 class="text-lg font-semibold text-foreground">{data.user.name || 'User'}</h2>
						<p class="text-sm text-muted-foreground">{data.user.email}</p>
						<p class="text-xs text-muted-foreground">
							Member since {new Date(data.user.createdAt).toLocaleDateString()}
						</p>
					</div>
				</div>
			</div>
		{/if}

		<Separator />

		<div class="space-y-3">
			<h3 class="text-lg font-medium text-foreground">Appearance</h3>
			<div class="flex items-center justify-between rounded-lg border border-border p-4">
				<div class="space-y-0.5">
					<div class="text-sm font-medium text-foreground">Theme</div>
					<div class="text-xs text-muted-foreground">Switch between light and dark themes</div>
				</div>
				<ModeToggle />
			</div>
		</div>

		<Separator />

		<div class="space-y-3">
			<h3 class="text-lg font-medium text-foreground">Data</h3>
			<div class="rounded-lg border border-border">
				<div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
					<div class="space-y-0.5">
						<p class="text-sm font-medium text-foreground">Export sessions</p>
						<p class="text-xs text-muted-foreground">Download your sessions as a CSV file.</p>
					</div>
					<Button
						variant="outline"
						onclick={handleExport}
						disabled={isExporting || isImporting}
						class="sm:w-auto"
					>
						<Download />
						{isExporting ? 'Exporting…' : 'Export'}
					</Button>
				</div>
				<Separator />
				<div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
					<div class="space-y-0.5">
						<p class="text-sm font-medium text-foreground">Import sessions</p>
						<p class="text-xs text-muted-foreground">Add sessions from a CSV file.</p>
					</div>
					<Button
						variant="outline"
						onclick={openImportPicker}
						disabled={isExporting || isImporting}
						class="sm:w-auto"
					>
						<Upload />
						{isImporting ? 'Importing…' : 'Import'}
					</Button>
					<input
						{@attach setImportInput}
						type="file"
						accept=".csv,text/csv"
						class="hidden"
						onchange={handleImport}
					/>
				</div>
			</div>
		</div>

		<Separator />

		<div class="space-y-3">
			<form method="POST" action="?/signOut" {@attach fromAction(enhance)}>
				<Button
					variant="outline"
					type="submit"
					class="flex h-9 w-full items-center justify-center gap-2"
				>
					<LogOut />
					Sign Out
				</Button>
			</form>

			{#if form?.action === 'signOut' && form.message}
				<div class="rounded-lg bg-destructive/10 p-3">
					<p class="text-sm text-destructive">{form.message}</p>
				</div>
			{/if}

			<Dialog.Root bind:open={isDeleteDialogOpen}>
				<Dialog.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="destructive" class="w-full">
							<Trash />
							Delete Account
						</Button>
					{/snippet}
				</Dialog.Trigger>
				<Dialog.Content class="sm:max-w-md">
					<Dialog.Header>
						<div class="flex items-center gap-3">
							<div
								class="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10"
							>
								<TriangleAlert class="h-5 w-5 text-destructive" />
							</div>
							<div>
								<Dialog.Title class="text-start">Delete Account</Dialog.Title>
								<Dialog.Description class="text-start">
									This action cannot be undone.
								</Dialog.Description>
							</div>
						</div>
					</Dialog.Header>
					<div class="py-4">
						<div class="rounded-lg bg-destructive/10 p-4">
							<h4 class="mb-2 font-semibold text-destructive">This will permanently delete:</h4>
							<ul class="list-inside list-disc space-y-1 text-sm text-destructive">
								<li>Your account and profile information</li>
								<li>All your categories and activities</li>
								<li>All your time tracking sessions</li>
								<li>All your statistics and progress data</li>
							</ul>
						</div>
						{#if form?.action === 'deleteAccount' && form.message}
							<div class="mt-4 rounded-lg bg-destructive/10 p-3">
								<p class="text-sm text-destructive">{form.message}</p>
							</div>
						{/if}
					</div>
					<form
						method="POST"
						action="?/deleteAccount"
						{@attach fromAction(enhance)}
						class="contents"
					>
						<Dialog.Footer class="gap-2">
							<Button variant="outline" type="button" onclick={closeDeleteDialog}>Cancel</Button>
							<Button variant="destructive" type="submit">
								<Trash />
								Delete Account
							</Button>
						</Dialog.Footer>
					</form>
				</Dialog.Content>
			</Dialog.Root>
		</div>
	</div>
</div>
