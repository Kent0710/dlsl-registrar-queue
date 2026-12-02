<script lang="ts">
	import type { Snippet } from 'svelte';
	import SidebarNav from './SidebarNav.svelte';
	import Tabs, { type TabItem } from './Tabs.svelte';

	interface Props {
		items: readonly TabItem[];
		activeIndex: number;
		ariaLabel: string;
		onSelect: (index: number) => void;
		sidebarExtraAfterIndex?: number;
		sidebarExtra?: Snippet;
		children: Snippet;
	}

	let {
		items,
		activeIndex,
		ariaLabel,
		onSelect,
		sidebarExtraAfterIndex = -1,
		sidebarExtra,
		children
	}: Props = $props();
</script>

<div
	class="flex flex-1 flex-col gap-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-stretch lg:gap-8"
>
	<!-- Mobile Top Tabs -->
	<div class="lg:hidden">
		<Tabs {items} {activeIndex} {ariaLabel} onChange={onSelect} />
	</div>

	<!-- Desktop Line-Sectioned Sidebar -->
	<SidebarNav
		{items}
		{activeIndex}
		{ariaLabel}
		{onSelect}
		extraAfterIndex={sidebarExtraAfterIndex}
		extra={sidebarExtra}
	/>

	<!-- Main Workspace Area -->
	<div class="flex min-w-0 flex-1 flex-col gap-5 lg:py-8">
		{@render children()}
	</div>
</div>
