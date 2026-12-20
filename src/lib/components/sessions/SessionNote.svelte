<script lang="ts">
	let { text, label }: { text: string; label: string } = $props();
	const id = $props.id();
	let expanded = $state(false);
	let clipped = $state(false);

	function measure(node: HTMLElement) {
		let frame: number;
		const observer = new ResizeObserver(() => {
			// Toggling the button can resize the surrounding scroll area.
			frame = requestAnimationFrame(() => {
				if (!expanded) clipped = node.scrollHeight > node.clientHeight;
			});
		});
		observer.observe(node);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}
</script>

{#key text}
	<p
		{id}
		{@attach measure}
		class={['wrap-anywhere whitespace-pre-line', !expanded && 'line-clamp-3']}
	>
		{text}
	</p>
{/key}
{#if clipped || expanded}
	{const toggle = $derived(expanded ? 'Show less' : 'Show more')}
	<button
		type="button"
		class="min-h-7 text-xs font-medium text-foreground hover:underline"
		aria-controls={id}
		aria-expanded={expanded}
		aria-label={`${toggle} note for ${label}`}
		onclick={() => (expanded = !expanded)}
	>
		{toggle}
	</button>
{/if}
