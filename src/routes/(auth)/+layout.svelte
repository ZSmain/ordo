<script lang="ts">
	let { children } = $props();
</script>

<svelte:head>
	<title>Authentication - Ordo</title>
</svelte:head>

<div class="min-h-dvh bg-background">
	{@render children?.()}
</div>
