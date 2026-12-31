<script lang="ts" module>
	export type SessionNoteTarget = {
		sessionId: number;
		activityId?: number | null;
		activityName: string;
		categoryName?: string;
		startedAt: number | Date | null;
		stoppedAt?: number | Date | null;
		durationSeconds?: number | null;
		initialNotes: string;
	};
</script>

<script lang="ts">
	import { updateSessionNotesAction } from '#lib/db/actions.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Drawer from '#lib/components/ui/drawer/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { timerStore } from '#lib/stores/index.js';
	import { SESSION_NOTES_MAX_LENGTH } from '#lib/tracker/session-notes.js';
	import { formatDuration } from '#lib/time/index.js';
	import { onMount } from 'svelte';

	interface Props {
		open?: boolean;
		target: SessionNoteTarget | null;
	}

	let { open = $bindable(false), target }: Props = $props();

	const textareaId = 'session-note-drawer-textarea';
	const statusId = 'session-note-drawer-status';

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

	const sessionLabel = $derived(
		[target?.categoryName, target?.activityName].filter(Boolean).join(' / ')
	);

	function formatSessionTime(value: number | Date | null | undefined): string | null {
		if (!value) return null;
		return new Date(value).toLocaleString('en-US', {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		});
	}

	const startedLabel = $derived(formatSessionTime(target?.startedAt));
	const stoppedLabel = $derived(formatSessionTime(target?.stoppedAt));

	const description = $derived(
		[
			startedLabel ? `Started ${startedLabel}` : null,
			stoppedLabel ? `Ended ${stoppedLabel}` : null,
			target?.durationSeconds != null ? formatDuration(target.durationSeconds) : null
		]
			.filter(Boolean)
			.join(' · ') || null
	);

	const timerState = $derived(timerStore.current);

	const effectiveSessionId = $derived.by(() => {
		if (target && target.sessionId > 0) return target.sessionId;
		if (
			target?.activityId &&
			timerState.isActive &&
			timerState.activityId === target.activityId &&
			timerState.sessionId &&
			timerState.sessionId > 0
		) {
			return timerState.sessionId;
		}
		return null;
	});

	let wasOpen = false;
	$effect(() => {
		if (open && !wasOpen) {
			clearTimeout(saveTimer);
			draft = target?.initialNotes ?? '';
			lastSaved = draft;
			saveStatus = draft.trim() ? 'saved' : 'idle';
		}
		wasOpen = open;
	});

	function queueSave(snapshot: string, sessionId: number) {
		saveChain = saveChain
			.then(async () => {
				saveStatus = 'saving';
				try {
					await updateSessionNotesAction({ sessionId, notes: snapshot }).when('settled');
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
		const sessionId = effectiveSessionId;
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
		const sessionId = effectiveSessionId;
		if (draft !== lastSaved && sessionId) {
			return queueSave(draft, sessionId);
		}
		return saveChain;
	}

	function handleOpenChange(newOpen: boolean) {
		open = newOpen;
		if (!newOpen) {
			void flushSave();
		}
	}

	async function handleDone() {
		if (!effectiveSessionId) {
			open = false;
			return;
		}
		await flushSave();
		while (draft !== lastSaved && saveStatus !== 'error') {
			await flushSave();
		}
		if (saveStatus === 'error') return;
		open = false;
	}

	function handleInput(event: Event & { currentTarget: HTMLTextAreaElement }) {
		draft = event.currentTarget.value;
		if (timerState.isActive && effectiveSessionId === timerState.sessionId) {
			timerStore.updateNotes(draft);
		}
		scheduleSave();
	}

	function handleKeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
			event.preventDefault();
			void handleDone();
		}
	}

	onMount(() => {
		return () => {
			void flushSave();
		};
	});
</script>

<Drawer.Root {open} onOpenChange={handleOpenChange}>
	<Drawer.Content>
		<div class="mx-auto flex w-full max-w-md flex-col">
			<Drawer.Header>
				<Drawer.Title class="text-center">{sessionLabel || 'Note'}</Drawer.Title>
				{#if description}
					<Drawer.Description class="text-center">{description}</Drawer.Description>
				{/if}
			</Drawer.Header>

			<div class="space-y-2 px-4">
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
					onkeydown={handleKeydown}
					rows={5}
					maxlength={SESSION_NOTES_MAX_LENGTH}
					class="max-h-56 min-h-32"
					aria-describedby={statusId}
					aria-invalid={saveStatus === 'error' ? true : undefined}
				/>
			</div>

			<Drawer.Footer class="pb-[max(1rem,env(safe-area-inset-bottom))]">
				<div class="flex items-center justify-between gap-3">
					<div class="flex min-w-0 items-center gap-2">
						<span
							id={statusId}
							role="status"
							aria-live="polite"
							class={saveStatus === 'error'
								? 'text-xs text-destructive'
								: 'text-xs text-muted-foreground'}
						>
							{saveStatusText}
						</span>
						{#if saveStatus === 'error'}
							<Button size="sm" variant="ghost" onclick={() => void flushSave()}>Retry</Button>
						{/if}
					</div>
					<Button onclick={() => void handleDone()}>Done</Button>
				</div>
			</Drawer.Footer>
		</div>
	</Drawer.Content>
</Drawer.Root>
