<script lang="ts">
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { quintOut } from 'svelte/easing';
	import type { PublicQueueTicket, RegistrarWindowRow } from '$lib/database.types';
	import { animateDirectFlip } from '$lib/utils/flip';
	import { formatManilaTime } from '$lib/utils/queue';

	interface Props {
		openWindows: RegistrarWindowRow[];
		servingByWindow: Record<number, PublicQueueTicket>;
		waiting: PublicQueueTicket[];
		trackedNumber: number | null;
		isConnected: boolean;
	}

	let { openWindows, servingByWindow, waiting, trackedNumber, isConnected }: Props = $props();

	let stageEl = $state<HTMLDivElement | null>(null);
	let prefersReducedMotion = $state(false);
	const waitingRects = new Map<string, DOMRect>();
	let prevServingIds = new Set<string>();

	$effect.pre(() => {
		void waiting;
		void servingByWindow;
		waitingRects.clear();
		if (!stageEl) return;
		const nodes = stageEl.querySelectorAll<HTMLElement>('[data-waiting-ticket-id]');
		for (const el of nodes) {
			const id = el.dataset.waitingTicketId;
			if (id) {
				waitingRects.set(id, el.getBoundingClientRect());
			}
		}
	});

	$effect(() => {
		const currentTickets = Object.values(servingByWindow);
		const nextIds = new Set(currentTickets.map((t) => t.id));

		if (!prefersReducedMotion && stageEl) {
			for (const ticket of currentTickets) {
				if (!prevServingIds.has(ticket.id)) {
					const fromRect = waitingRects.get(ticket.id);
					const targetEl = stageEl.querySelector<HTMLElement>(
						`[data-serving-ticket-id="${ticket.id}"]`
					);
					if (fromRect && targetEl) {
						animateDirectFlip({
							fromRect,
							toRect: targetEl.getBoundingClientRect(),
							targetEl
						});
					}
				}
			}
		}

		prevServingIds = nextIds;
	});

	onMount(() => {
		const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = motionQuery.matches;
		const handleMotionChange = (event: MediaQueryListEvent) => {
			prefersReducedMotion = event.matches;
		};
		motionQuery.addEventListener('change', handleMotionChange);
		return () => motionQuery.removeEventListener('change', handleMotionChange);
	});
</script>

<div bind:this={stageEl} class="flex flex-col py-2">
	<!-- Currently Serving Section -->
	<section aria-labelledby="now-serving-heading" class="flex flex-col gap-5">
		<div class="flex items-baseline justify-between gap-3">
			<h1 id="now-serving-heading" class="text-lg font-semibold tracking-tight text-ink">
				Currently Serving
			</h1>
			<p class="text-xs text-ink-muted">
				{isConnected ? 'Live' : 'Reconnecting'}
			</p>
		</div>

		{#if openWindows.length === 0}
			<div class="w-full rounded-2xl border border-line bg-surface px-6 py-8 text-center">
				<p class="text-sm text-ink-muted">All registrar windows are currently closed.</p>
			</div>
		{:else}
			<div
				class="grid w-full gap-3 {openWindows.length === 1
					? 'grid-cols-1'
					: 'grid-cols-2'}"
			>
				{#each openWindows as win (win.window_number)}
					{@const ticket = servingByWindow[win.window_number] ?? null}
					{#if ticket}
						{#key ticket.id}
							<div
								data-serving-ticket-id={ticket.id}
								class="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-primary/50 bg-primary-subtle px-5 py-6 text-center"
							>
								<p class="text-xs font-medium text-ink-secondary">{win.label}</p>
								<p
									class="mt-1 font-bold tracking-tight text-primary tabular-nums {openWindows.length === 1
										? 'text-6xl'
										: 'text-4xl'}"
								>
									{ticket.queue_number}
								</p>
								{#if ticket.last_called_at}
									<p class="mt-1.5 text-xs text-ink-muted">
										Called {formatManilaTime(ticket.last_called_at)}
									</p>
								{/if}
							</div>
						{/key}
					{:else}
						<div
							class="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-line bg-surface px-5 py-6 text-center"
						>
							<p class="text-xs font-medium text-ink-secondary">{win.label}</p>
							<p class="mt-1 text-3xl font-semibold text-ink-muted tabular-nums">---</p>
							<p class="mt-1 text-xs text-ink-muted">Open</p>
						</div>
					{/if}
				{/each}
			</div>
		{/if}
	</section>

	<!-- Clean Structural Divider -->
	<hr class="my-7 border-line" />

	<!-- Waiting Queue Section -->
	<section aria-labelledby="waiting-queue-heading" class="flex flex-col gap-5">
		<div class="flex items-baseline justify-between gap-3">
			<h2 id="waiting-queue-heading" class="text-lg font-semibold tracking-tight text-ink">
				Waiting Queue
			</h2>
			<p class="text-xs text-ink-muted tabular-nums">
				{waiting.length} waiting in line
			</p>
		</div>

		{#if waiting.length === 0}
			<div class="w-full rounded-2xl border border-line bg-surface px-6 py-8 text-center">
				<p class="text-sm text-ink-muted">No students currently waiting in line.</p>
			</div>
		{:else}
			<ol class="flex w-full flex-col gap-3">
				{#each waiting as ticket, index (ticket.id)}
					{@const isTracked = trackedNumber === ticket.queue_number}
					<li
						data-waiting-ticket-id={ticket.id}
						animate:flip={{ duration: prefersReducedMotion ? 0 : 360, easing: quintOut }}
						class="flex flex-col items-center justify-center rounded-2xl border px-6 py-5 text-center transition-colors duration-150 {isTracked
							? 'border-primary bg-primary-subtle'
							: 'border-line bg-surface'}"
					>
						<span
							class="text-3xl font-bold tracking-tight tabular-nums {isTracked
								? 'text-primary'
								: 'text-ink'}"
						>
							{ticket.queue_number}
						</span>
						<span class="mt-1 text-xs {isTracked ? 'font-medium text-primary' : 'text-ink-muted'}">
							{#if isTracked}
								Your number &middot; {index === 0 ? 'Next in line' : `#${index + 1} in line`}
							{:else if index === 0}
								Next in line
							{:else}
								#{index + 1} in line
							{/if}
						</span>
					</li>
				{/each}
			</ol>
		{/if}
	</section>
</div>
