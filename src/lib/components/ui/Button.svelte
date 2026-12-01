<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
	type Size = 'sm' | 'md' | 'lg';

	interface Props extends HTMLButtonAttributes {
		variant?: Variant;
		size?: Size;
		fullWidth?: boolean;
		loading?: boolean;
		children: Snippet;
	}

	let {
		variant = 'primary',
		size = 'md',
		fullWidth = false,
		loading = false,
		disabled = false,
		type = 'button',
		class: className = '',
		children,
		...rest
	}: Props = $props();

	const variantClasses: Record<Variant, string> = {
		primary:
			'bg-primary text-primary-ink hover:bg-primary-hover active:scale-99 border border-transparent',
		secondary:
			'bg-secondary text-secondary-ink hover:bg-secondary-hover active:scale-99 border border-line',
		ghost:
			'bg-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink border border-transparent',
		danger:
			'bg-danger text-danger-ink hover:bg-danger-hover active:scale-99 border border-transparent'
	};

	const sizeClasses: Record<Size, string> = {
		sm: 'min-h-9 px-3 py-1.5 text-xs font-medium rounded-lg',
		md: 'min-h-11 px-4 py-2.5 text-sm font-medium rounded-xl',
		lg: 'min-h-12 px-5 py-3 text-base font-semibold rounded-xl'
	};
</script>

<button
	{type}
	disabled={disabled || loading}
	class="inline-flex cursor-pointer items-center justify-center gap-2 transition-all duration-150 ease-standard disabled:cursor-not-allowed disabled:opacity-50 {variantClasses[
		variant
	]} {sizeClasses[size]} {fullWidth ? 'w-full' : ''} {className}"
	{...rest}
>
	{#if loading}
		<span class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
		></span>
	{/if}
	{@render children()}
</button>
