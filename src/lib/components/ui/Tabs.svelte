<script lang="ts">
	export interface TabItem {
		id: string;
		label: string;
		mobileLabel?: string;
		meta?: string;
	}

	interface Props {
		items: readonly TabItem[];
		activeIndex: number;
		ariaLabel: string;
		onChange: (index: number) => void;
	}

	let { items, activeIndex, ariaLabel, onChange }: Props = $props();
</script>

<div
	role="tablist"
	aria-label={ariaLabel}
	class="grid w-full gap-1 rounded-xl border border-line bg-surface-subtle p-1"
	style="grid-template-columns: repeat({items.length}, minmax(0, 1fr));"
>
	{#each items as item, index (item.id)}
		{@const isActive = activeIndex === index}
		<button
			type="button"
			role="tab"
			aria-selected={isActive}
			onclick={() => onChange(index)}
			class="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-all duration-150 {isActive
				? 'border-line bg-surface font-semibold text-primary shadow-xs'
				: 'border-transparent bg-transparent font-medium text-ink-secondary hover:text-ink'}"
		>
			{#if item.mobileLabel}
				<span class="sm:hidden">{item.mobileLabel}</span>
				<span class="hidden sm:inline">{item.label}</span>
			{:else}
				<span>{item.label}</span>
			{/if}
			{#if item.meta}
				<span class="text-xs text-ink-muted tabular-nums">({item.meta})</span>
			{/if}
		</button>
	{/each}
</div>
