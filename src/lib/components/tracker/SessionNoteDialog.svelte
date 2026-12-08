<script lang="ts">
	import { updateSessionNotes } from '#lib/api/data.remote.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { SESSION_NOTES_MAX_LENGTH } from '#lib/tracker/session-notes.js';
	import { formatDuration } from '#lib/time/index.js';

	interface Props {
		sessionId: number;
		activityName: string;
		categoryName?: string;
		durationSeconds: number | null;
		initialNotes: string;
		onClose: () => void;
	}

	let { sessionId, activityName, categoryName, durationSeconds, initialNotes, onClose }: Props =
		$props();

	const textareaId = 'session-note-dialog-textarea';
	const errorId = 'session-note-dialog-error';

	let dialogOpen = $state(true);
	// svelte-ignore state_referenced_locally
	let draft = $state(initialNotes);
	let saving = $state(false);
	let error = $state<string | null>(null);
	let closed = false;

	const sessionLabel = $derived([categoryName, activityName].filter(Boolean).join(' / '));

	function requestClose() {
		if (closed) return;
		closed = true;
		onClose();
	}

	function handleOpenChange(open: boolean) {
		dialogOpen = open;
		if (!open) {
			requestClose();
		}
	}

	async function handleSave() {
		if (saving) return;

		try {
			saving = true;
			error = null;
			await updateSessionNotes({ sessionId, notes: draft });
			requestClose();
		} catch (err) {
			console.error('Failed to save session note:', err);
			error = "Couldn't save note.";
		} finally {
			saving = false;
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
			event.preventDefault();
			void handleSave();
		}
	}
</script>

<Dialog.Root open={dialogOpen} onOpenChange={handleOpenChange}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{sessionLabel}</Dialog.Title>
			{#if durationSeconds != null}
				<Dialog.Description>{formatDuration(durationSeconds)}</Dialog.Description>
			{/if}
		</Dialog.Header>

		<div class="space-y-2">
			<div class="flex items-baseline justify-between gap-3">
				<Label for={textareaId} class="text-sm font-medium">Note</Label>
				<span class="text-xs text-muted-foreground tabular-nums">
					{draft.length.toLocaleString('en-US')} / {SESSION_NOTES_MAX_LENGTH.toLocaleString(
						'en-US'
					)}
				</span>
			</div>
			<Textarea
				id={textareaId}
				autofocus
				value={draft}
				oninput={(event) => (draft = event.currentTarget.value)}
				onkeydown={handleKeydown}
				rows={5}
				maxlength={SESSION_NOTES_MAX_LENGTH}
				disabled={saving}
				aria-describedby={error ? errorId : undefined}
				aria-invalid={error ? true : undefined}
			/>
			{#if error}
				<p id={errorId} class="text-sm text-destructive" role="alert">{error}</p>
			{/if}
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={requestClose} disabled={saving}>Skip</Button>
			<Button onclick={handleSave} disabled={saving}>
				{saving ? 'Saving…' : 'Save'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
