<script lang="ts">
	import { updateSessionNotes } from '#lib/api/data.remote.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { timerStore } from '#lib/stores/index.js';
	import { SESSION_NOTES_MAX_LENGTH } from '#lib/tracker/session-notes.js';
	import { NotebookPen, PencilLine } from '@lucide/svelte';
	import { onMount } from 'svelte';

	const textareaId = 'active-session-note';

	const timerState = $derived(timerStore.current);

	const hasNote = $derived((timerState.notes ?? '').trim().length > 0);
	const validSessionId = $derived(
		typeof timerState.sessionId === 'number' && timerState.sessionId > 0
			? timerState.sessionId
			: undefined
	);
	const canEditNote = $derived(validSessionId !== undefined);

	let noteOpen = $state(false);
	let draft = $state('');
	let lastSaved = $state('');
	let saveStatus = $state<'idle' | 'pending' | 'saving' | 'saved' | 'error'>('idle');
	let saveTimer: ReturnType<typeof setTimeout> | undefined;
	let saveChain: Promise<void> = Promise.resolve();

	const saveStatusText = $derived(
		{
			idle: '',
			pending: 'Saving…',
			saving: 'Saving…',
			saved: 'Saved',
			error: "Couldn't save"
		}[saveStatus]
	);

	function queueSave(snapshot: string, sessionId: number) {
		saveChain = saveChain
			.then(async () => {
				saveStatus = 'saving';
				try {
					await updateSessionNotes({ sessionId, notes: snapshot });
					if (snapshot === draft) {
						lastSaved = snapshot;
						saveStatus = 'saved';
					}
				} catch (err) {
					console.error('Failed to save session note:', err);
					if (snapshot === draft) {
						saveStatus = 'error';
					}
				}
			})
			.catch(() => undefined);
		return saveChain;
	}

	function scheduleSave() {
		clearTimeout(saveTimer);
		const snapshot = draft;
		const sessionId = validSessionId;
		if (snapshot === lastSaved) {
			saveStatus = snapshot.trim() ? 'saved' : 'idle';
			return;
		}
		if (!sessionId) {
			return;
		}
		saveStatus = 'pending';
		saveTimer = setTimeout(() => {
			void queueSave(snapshot, sessionId);
		}, 500);
	}

	function flushSave() {
		clearTimeout(saveTimer);
		const sessionId = validSessionId;
		if (draft !== lastSaved && sessionId) {
			return queueSave(draft, sessionId);
		}
		return saveChain;
	}

	function handleOpenChange(open: boolean) {
		noteOpen = open;
		if (open) {
			const fresh = timerStore.current.notes ?? '';
			const wasError = saveStatus === 'error';
			draft = fresh;
			lastSaved = wasError ? '' : fresh;
			saveStatus = fresh.trim() ? (wasError ? 'error' : 'saved') : 'idle';
		} else {
			void flushSave();
		}
	}

	function handleInput(event: Event & { currentTarget: HTMLTextAreaElement }) {
		draft = event.currentTarget.value;
		timerStore.updateNotes(draft);
		scheduleSave();
	}

	onMount(() => {
		return () => {
			void flushSave();
		};
	});
</script>

{#if timerState.isActive}
	<Popover.Root bind:open={noteOpen} onOpenChange={handleOpenChange}>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					variant={hasNote ? 'secondary' : 'default'}
					size="lg"
					class="relative h-14 w-14 rounded-full shadow-lg"
					disabled={!canEditNote}
					aria-label={hasNote ? 'Edit note' : 'Add note'}
				>
					{#if hasNote}
						<PencilLine />
					{:else}
						<NotebookPen />
					{/if}
					{#if hasNote}
						<span
							class="absolute top-1 right-1 size-3 rounded-full bg-primary ring-2 ring-background"
							aria-hidden="true"
						></span>
					{/if}
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content side="top" align="end" class="w-80 max-w-[calc(100vw-2rem)] p-3">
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
					oninput={handleInput}
					rows={4}
					maxlength={SESSION_NOTES_MAX_LENGTH}
				/>
				<div class="text-xs">
					<span
						role="status"
						aria-live="polite"
						class={saveStatus === 'error' ? 'text-destructive' : 'text-muted-foreground'}
					>
						{saveStatusText}
					</span>
				</div>
			</div>
		</Popover.Content>
	</Popover.Root>
{/if}
