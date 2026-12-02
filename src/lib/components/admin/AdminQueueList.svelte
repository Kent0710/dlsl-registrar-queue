<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { cubicOut, quintOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';
	import Button from '$lib/components/ui/Button.svelte';
	import type { AdminQueueTicket, RegistrarWindowRow, TicketStatus } from '$lib/database.types';
	import { animateDirectFlip } from '$lib/utils/flip';
	import { formatManilaTime } from '$lib/utils/queue';

	type RollbackFn = (errorMessage?: string) => void;

	interface Props {
		activeWindow: number;
		windows: RegistrarWindowRow[];
		servingByWindow: Record<number, AdminQueueTicket>;
		waiting: AdminQueueTicket[];
		onSelectWindow: (win: number) => void;
		onOptimisticToggleWindow: (windowNumber: number, nextOpen: boolean) => RollbackFn;
		onOptimisticAddWindow: () => RollbackFn;
		onOptimisticCallNext: (windowNumber: number) => RollbackFn;
		onOptimisticRecall: (ticketId: string) => RollbackFn;
		onOptimisticSetStatus: (
			ticketId: string,
			status: TicketStatus,
			windowNumber?: number
		) => RollbackFn;
	}

	let {
		activeWindow,
		windows,
		servingByWindow,
		waiting,
		onSelectWindow,
		onOptimisticToggleWindow,
		onOptimisticAddWindow,
		onOptimisticCallNext,
		onOptimisticRecall,
		onOptimisticSetStatus
	}: Props = $props();

	let stageEl = $state<HTMLDivElement | null>(null);
	let prefersReducedMotion = $state(false);
	const waitingRects = new Map<string, DOMRect>();
	let prevActiveWindow: number | null = null;
	let prevServingId: string | null = null;

	const selectedWindowRow = $derived(
		windows.find((w) => w.window_number === activeWindow) ?? null
	);
	const openWindows = $derived(windows.filter((w) => w.is_open));
	const serving = $derived(servingByWindow[activeWindow] ?? null);

	$effect.pre(() => {
		void waiting;
		void serving;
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
		const nextId = serving?.id ?? null;
		const sameWindow = prevActiveWindow === activeWindow;

		if (!prefersReducedMotion && sameWindow && serving && nextId !== prevServingId && stageEl) {
			const fromRect = waitingRects.get(serving.id);
			const targetEl = stageEl.querySelector<HTMLElement>(
				`[data-window-pane="${activeWindow}"] [data-serving-ticket-id="${serving.id}"]`
			);
			if (fromRect && targetEl) {
				animateDirectFlip({
					fromRect,
					toRect: targetEl.getBoundingClientRect(),
					targetEl
				});
			}
		}

		prevActiveWindow = activeWindow;
		prevServingId = nextId;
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

	function withOptimistic(apply: () => RollbackFn) {
		return () => {
			const rollback = apply();
			return async ({
				result,
				update
			}: {
				result: { type: string; data?: Record<string, unknown> };
				update: (options?: { reset?: boolean; invalidateAll?: boolean }) => Promise<void>;
			}) => {
				if (result.type === 'failure') {
					const errMsg =
						typeof result.data?.actionError === 'string'
							? result.data.actionError
							: 'Please try again.';
					rollback(errMsg);
					await update({ reset: false });
					return;
				}
				if (result.type === 'error') {
					rollback('Unable to reach the server. Changes were reverted.');
					return;
				}
				await update({ reset: false });
			};
		};
	}
</script>

<div bind:this={stageEl} class="flex flex-col gap-6">
	<!-- Mobile Window Tabs (Desktop uses the Sidebar Window Dropdown) -->
	<section aria-labelledby="window-selector-heading" class="flex flex-col gap-3 lg:hidden">
		<div class="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
			<div
				class="flex flex-1 flex-wrap items-center gap-1.5"
				role="tablist"
				aria-label="Registrar windows"
			>
				{#each windows as win (win.window_number)}
					{@const isSelected = activeWindow === win.window_number}
					{@const winTicket = servingByWindow[win.window_number] ?? null}
					<button
						type="button"
						role="tab"
						aria-selected={isSelected}
						onclick={() => onSelectWindow(win.window_number)}
						class="inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-sm transition-colors duration-150 {isSelected
							? 'border-primary/40 bg-primary-subtle font-semibold text-primary'
							: win.is_open
								? 'border-transparent font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink'
								: 'border-transparent font-medium text-ink-muted opacity-65 hover:opacity-100'}"
					>
						<span>{win.label}</span>
						{#if !win.is_open || winTicket}
							<span class="text-xs tabular-nums">
								{!win.is_open ? '(Offline)' : `(${winTicket?.queue_number})`}
							</span>
						{/if}
					</button>
				{/each}
			</div>

			<div class="flex shrink-0 items-center gap-2">
				{#if selectedWindowRow}
					<form
						method="POST"
						action="?/toggleWindow"
						use:enhance={withOptimistic(() =>
							onOptimisticToggleWindow(selectedWindowRow.window_number, !selectedWindowRow.is_open)
						)}
					>
						<input type="hidden" name="windowNumber" value={selectedWindowRow.window_number} />
						<input
							type="hidden"
							name="isOpen"
							value={selectedWindowRow.is_open ? 'false' : 'true'}
						/>
						<Button
							type="submit"
							variant={selectedWindowRow.is_open ? 'secondary' : 'primary'}
							size="sm"
						>
							{selectedWindowRow.is_open
								? `Set W${selectedWindowRow.window_number} Offline`
								: `Open W${selectedWindowRow.window_number}`}
						</Button>
					</form>
				{/if}

				{#if windows.length < 12}
					<form method="POST" action="?/addWindow" use:enhance={withOptimistic(onOptimisticAddWindow)}>
						<Button type="submit" variant="secondary" size="sm">
							Add Window
						</Button>
					</form>
				{/if}
			</div>
		</div>
	</section>

	<!-- Currently Serving Section (Clean Basic Entrance on Window Switch) -->
	{#key activeWindow}
		{@const win = selectedWindowRow}
		<section
			data-window-pane={activeWindow}
			in:fly={{ y: prefersReducedMotion ? 0 : 8, duration: prefersReducedMotion ? 0 : 180, easing: cubicOut, opacity: 0 }}
			aria-labelledby="admin-serving-heading"
			class="flex flex-col gap-4"
		>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<h2
					id="admin-serving-heading"
					class="text-lg font-semibold tracking-tight text-ink"
				>
					Currently Serving &middot; {win ? win.label : `Window ${activeWindow}`}
				</h2>
				<div class="flex items-center gap-3">
					{#if win}
						<form
							method="POST"
							action="?/toggleWindow"
							class="hidden lg:block"
							use:enhance={withOptimistic(() =>
								onOptimisticToggleWindow(win.window_number, !win.is_open)
							)}
						>
							<input type="hidden" name="windowNumber" value={win.window_number} />
							<input type="hidden" name="isOpen" value={win.is_open ? 'false' : 'true'} />
							<Button
								type="submit"
								variant={win.is_open ? 'secondary' : 'primary'}
								size="sm"
							>
								{win.is_open ? `Set W${win.window_number} Offline` : `Open W${win.window_number}`}
							</Button>
						</form>
					{/if}
				</div>
			</div>

			<div class="flex flex-col gap-3">
				{#if serving}
					{#key serving.id}
						<div
							data-serving-ticket-id={serving.id}
							class="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-primary/50 bg-primary-subtle p-5 text-center"
						>
							<p class="text-5xl font-bold tracking-tight text-primary tabular-nums">
								{serving.queue_number}
							</p>
							<p class="mt-1 text-base font-semibold text-ink">
								{serving.student_name}
							</p>
							<p class="mt-0.5 text-xs text-ink-muted">
								{win ? win.label : `Window ${activeWindow}`} &middot; Called {formatManilaTime(
									serving.last_called_at
								)}
								&middot; Alert #{serving.call_count}
							</p>
						</div>
					{/key}

					<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
						<form
							method="POST"
							action="?/callNext"
							use:enhance={withOptimistic(() => onOptimisticCallNext(activeWindow))}
						>
							<input type="hidden" name="windowNumber" value={activeWindow} />
							<Button
								type="submit"
								variant="primary"
								fullWidth
								disabled={waiting.length === 0 || !win?.is_open}
							>
								{waiting.length > 0 ? 'Complete & Call Next' : 'No Waiting Students'}
							</Button>
						</form>

						<form
							method="POST"
							action="?/recall"
							use:enhance={withOptimistic(() => onOptimisticRecall(serving.id))}
						>
							<input type="hidden" name="ticketId" value={serving.id} />
							<Button type="submit" variant="secondary" fullWidth>
								Recall / Alert Again
							</Button>
						</form>

						<form
							method="POST"
							action="?/complete"
							use:enhance={withOptimistic(() => onOptimisticSetStatus(serving.id, 'completed'))}
						>
							<input type="hidden" name="ticketId" value={serving.id} />
							<Button type="submit" variant="secondary" fullWidth>
								Mark Completed
							</Button>
						</form>

						<form
							method="POST"
							action="?/noShow"
							use:enhance={withOptimistic(() => onOptimisticSetStatus(serving.id, 'no_show'))}
						>
							<input type="hidden" name="ticketId" value={serving.id} />
							<Button
								type="submit"
								variant="secondary"
								fullWidth
								class="text-danger hover:bg-danger-subtle hover:text-danger"
							>
								Mark No-Show
							</Button>
						</form>
					</div>
				{:else if win && !win.is_open}
					<div class="flex min-h-36 flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-surface p-6 text-center">
						<p class="text-sm text-ink-muted">
							{win.label} is offline and hidden from students.
						</p>
						<form
							method="POST"
							action="?/toggleWindow"
							use:enhance={withOptimistic(() => onOptimisticToggleWindow(win.window_number, true))}
						>
							<input type="hidden" name="windowNumber" value={win.window_number} />
							<input type="hidden" name="isOpen" value="true" />
							<Button type="submit" variant="primary">
								Open {win.label}
							</Button>
						</form>
					</div>
				{:else}
					<div class="flex min-h-36 flex-col items-center justify-center gap-4 rounded-2xl border border-line bg-surface p-6 text-center">
						<p class="text-sm text-ink-muted">
							{win ? win.label : `Window ${activeWindow}`} is open and ready.
						</p>
						<form
							method="POST"
							action="?/callNext"
							use:enhance={withOptimistic(() => onOptimisticCallNext(activeWindow))}
						>
							<input type="hidden" name="windowNumber" value={activeWindow} />
							<Button type="submit" variant="primary" size="lg" disabled={waiting.length === 0}>
								{waiting.length > 0
									? `Call Next to ${win ? win.label : `Window ${activeWindow}`}`
									: 'Queue Is Empty'}
							</Button>
						</form>
					</div>
				{/if}
			</div>
		</section>
	{/key}

	<!-- Clean Structural Divider -->
	<hr class="border-line" />

	<!-- Waiting Queue Section (Smooth FLIP Upward Motion) -->
	<section aria-labelledby="admin-waiting-heading" class="flex flex-col gap-5">
		<div class="flex items-baseline justify-between gap-3">
			<h2 id="admin-waiting-heading" class="text-lg font-semibold tracking-tight text-ink">
				Waiting Queue
			</h2>
			<p class="text-xs text-ink-muted tabular-nums">
				{waiting.length} waiting in line
			</p>
		</div>

		{#if waiting.length === 0}
			<div class="w-full rounded-2xl border border-line bg-transparent px-6 py-8 text-center">
				<p class="text-sm text-ink-muted">Waiting line is clear.</p>
			</div>
		{:else}
			<ul class="flex w-full flex-col gap-3">
				{#each waiting as ticket (ticket.id)}
					<li
						data-waiting-ticket-id={ticket.id}
						animate:flip={{ duration: prefersReducedMotion ? 0 : 360, easing: quintOut }}
						class="flex flex-col gap-4 rounded-2xl border border-line bg-transparent p-5 sm:flex-row sm:items-stretch sm:justify-between"
					>
						<div class="flex flex-col justify-between gap-1 text-left">
							<div class="flex flex-col gap-0.5">
								<span class="text-xs text-ink-muted">
									Queued at {formatManilaTime(ticket.created_at)}
								</span>
								<span class="text-base font-medium text-ink">
									{ticket.student_name}
								</span>
							</div>
							<span class="mt-1 text-4xl font-bold tracking-tight text-ink tabular-nums">
								{ticket.queue_number}
							</span>
						</div>

						<div class="grid grid-cols-2 gap-2 sm:flex sm:items-stretch">
							{#each openWindows as win (win.window_number)}
								<form
									method="POST"
									action="?/serveSpecific"
									class="flex"
									use:enhance={withOptimistic(() =>
										onOptimisticSetStatus(ticket.id, 'serving', win.window_number)
									)}
								>
									<input type="hidden" name="ticketId" value={ticket.id} />
									<input type="hidden" name="windowNumber" value={win.window_number} />
									<button
										type="submit"
										class="flex min-h-16 w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-line bg-secondary px-3 py-2 text-center text-secondary-ink transition-all duration-150 hover:bg-secondary-hover active:scale-99 sm:min-w-20"
									>
										<span class="text-xs opacity-80">Call</span>
										<span class="text-sm font-semibold tabular-nums">W{win.window_number}</span>
									</button>
								</form>
							{/each}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
