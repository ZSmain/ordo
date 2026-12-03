<script lang="ts">
	import './../layout.css';

	let { children } = $props();
</script>

<svelte:head>
	<title>Authentication - Ordo</title>
</svelte:head>

<div class="min-h-dvh bg-background">
	{@render children?.()}
</div>
