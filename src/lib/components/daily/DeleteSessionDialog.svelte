<script lang="ts">
	import { deleteSession } from '#lib/api/daily.remote.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { formatDuration, formatTimeRange } from '#lib/time/index.js';
	import type { SessionDetailsDto } from '#lib/tracker/dtos.js';
	import { Trash } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { sessionViews } from './session-views.js';

	interface Props {
		open: boolean;
		session: SessionDetailsDto;
		onOpenChange: (open: boolean) => void;
		onSessionDeleted?: () => void;
	}

	let { open, session, onOpenChange, onSessionDeleted }: Props = $props();

	let loading = $state(false);
	let error = $state<string | null>(null);

	async function handleDelete() {
		try {
			loading = true;
			error = null;

			await deleteSession({ sessionId: session.id }).updates(...sessionViews);

			toast.success('Session deleted');
			onSessionDeleted?.();
			onOpenChange(false);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to delete session';
			toast.error('Failed to delete session');
		} finally {
			loading = false;
		}
	}

	function handleCancel() {
		error = null;
		onOpenChange(false);
	}
</script>

<Dialog.Root {open} {onOpenChange}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2 text-destructive">
				<Trash class="size-5" aria-hidden="true" />
				Delete Session
			</Dialog.Title>
			<Dialog.Description>
				This action cannot be undone. The session will be permanently deleted.
			</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4">
			{#if error}
				<div role="alert" class="rounded-md bg-destructive/10 p-3">
					<p class="text-sm text-destructive">{error}</p>
				</div>
			{/if}

			<div class="rounded-lg border bg-muted/50 p-4">
				<div class="flex items-center gap-3">
					<span class="text-lg">{session.activity.icon}</span>
					<div class="flex-1">
						<h3 class="font-medium">{session.activity.name}</h3>
						<p class="text-sm text-muted-foreground">
							{formatTimeRange(session.startedAt, session.stoppedAt)}
						</p>
						<p class="text-sm text-muted-foreground">
							Duration: {formatDuration(session.duration)}
						</p>
					</div>
				</div>
			</div>

			<p class="text-sm text-muted-foreground">
				Are you sure you want to delete this session? This will permanently remove the time tracking
				record.
			</p>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={handleCancel} disabled={loading}>Cancel</Button>
			<Button variant="destructive" onclick={handleDelete} disabled={loading}>
				{loading ? 'Deleting...' : 'Delete Session'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
