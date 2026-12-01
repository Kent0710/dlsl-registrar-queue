<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		label: string;
		id: string;
		error?: string | null;
		hint?: string | null;
		value?: string;
	}

	let {
		label,
		id,
		error = null,
		hint = null,
		value = $bindable(''),
		class: className = '',
		...rest
	}: Props = $props();
</script>

<div class="flex flex-col gap-1.5">
	<label for={id} class="text-xs font-medium tracking-wide text-ink-secondary uppercase">
		{label}
	</label>
	<input
		{id}
		bind:value
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
		class="min-h-11 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-primary focus:outline-none {error
			? 'border-danger'
			: 'border-line hover:border-line-strong'} {className}"
		{...rest}
	/>
	{#if error}
		<p id="{id}-error" class="text-xs text-danger" role="alert">
			{error}
		</p>
	{:else if hint}
		<p id="{id}-hint" class="text-xs text-ink-muted">
			{hint}
		</p>
	{/if}
</div>
