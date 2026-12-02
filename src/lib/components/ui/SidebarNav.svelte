<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { TabItem } from './Tabs.svelte';

	interface Props {
		items: readonly TabItem[];
		activeIndex: number;
		ariaLabel: string;
		onSelect: (index: number) => void;
		extraAfterIndex?: number;
		extra?: Snippet;
	}

	let {
		items,
		activeIndex,
		ariaLabel,
		onSelect,
		extraAfterIndex = -1,
		extra
	}: Props = $props();
</script>

<aside
	aria-label={ariaLabel}
	class="hidden lg:flex lg:flex-col lg:border-r lg:border-line lg:py-8 lg:pr-6"
>
	<nav class="sticky top-20 flex flex-col gap-1">
		{#each items as item, index (item.id)}
			{@const isActive = activeIndex === index}
			<button
				type="button"
				onclick={() => onSelect(index)}
				class="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 border-l-2 px-3 py-2 text-left text-sm transition-colors duration-150 {isActive
					? 'border-primary font-semibold text-primary'
					: 'border-transparent font-medium text-ink-secondary hover:border-line-strong hover:text-ink'}"
			>
				<span>{item.label}</span>
				{#if item.meta}
					<span class="text-xs tabular-nums {isActive ? 'text-primary' : 'text-ink-muted'}">
						{item.meta}
					</span>
				{/if}
			</button>

			{#if extra && extraAfterIndex === index}
				{@render extra()}
			{/if}
		{/each}
	</nav>
</aside>
