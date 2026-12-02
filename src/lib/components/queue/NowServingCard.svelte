<script lang="ts">
	import type { PublicQueueTicket, RegistrarWindowRow } from '$lib/database.types';
	import { formatManilaTime } from '$lib/utils/queue';

	interface Props {
		openWindows: RegistrarWindowRow[];
		servingByWindow: Record<number, PublicQueueTicket>;
		waitingCount: number;
		isConnected: boolean;
	}

	let { openWindows, servingByWindow, waitingCount, isConnected }: Props = $props();
</script>

<section
	aria-labelledby="now-serving-heading"
	class="rounded-2xl border border-line bg-surface p-5 transition-colors duration-200 sm:p-6"
>
	<div class="flex items-center justify-between gap-3 border-b border-line pb-4">
		<h1 id="now-serving-heading" class="text-sm font-semibold text-ink">
			Now Serving
		</h1>
		<p class="text-xs font-medium text-ink-muted">
			{isConnected ? 'Live updates active' : 'Reconnecting'}
		</p>
	</div>

	{#if openWindows.length === 0}
		<div class="py-10 text-center">
			<p class="text-sm text-ink-muted">
				All registrar windows are currently closed.
			</p>
		</div>
	{:else if openWindows.length === 1}
		{@const win = openWindows[0]}
		{@const ticket = servingByWindow[win.window_number] ?? null}
		<div class="flex flex-col items-center justify-center py-8 text-center">
			<p class="text-xs font-medium text-ink-secondary">{win.label}</p>
			{#if ticket}
				<div class="mt-2 flex flex-col items-center gap-1">
					<p class="text-6xl font-bold tracking-tight text-primary tabular-nums">
						{ticket.ticket_code}
					</p>
					{#if ticket.last_called_at}
						<p class="text-xs text-ink-muted">
							Called {formatManilaTime(ticket.last_called_at)}
						</p>
					{/if}
				</div>
			{:else}
				<p class="mt-2 text-5xl font-semibold text-ink-muted tabular-nums">---</p>
				<p class="mt-1 text-xs text-ink-muted">Open and ready</p>
			{/if}
		</div>
	{:else}
		<div class="grid grid-cols-2 gap-3 py-5">
			{#each openWindows as win (win.window_number)}
				{@const ticket = servingByWindow[win.window_number] ?? null}
				<div
					class="flex flex-col items-center justify-center rounded-xl border px-3 py-4 text-center transition-colors duration-150 {ticket
						? 'border-primary/40 bg-primary-subtle'
						: 'border-line bg-surface-subtle'}"
				>
					<p class="text-xs font-medium text-ink-secondary">
						{win.label}
					</p>

					{#if ticket}
						<div class="mt-1.5 flex flex-col items-center">
							<p class="text-4xl font-bold tracking-tight text-primary tabular-nums">
								{ticket.ticket_code}
							</p>
							{#if ticket.last_called_at}
								<p class="mt-1 text-xs text-ink-muted">
									{formatManilaTime(ticket.last_called_at)}
								</p>
							{/if}
						</div>
					{:else}
						<p class="mt-1.5 text-3xl font-semibold text-ink-muted tabular-nums">
							---
						</p>
						<p class="mt-1 text-xs text-ink-muted">Open</p>
					{/if}
				</div>
			{/each}
		</div>
	{/if}

	<div class="border-t border-line pt-4 text-center">
		<p class="text-xl font-semibold text-ink tabular-nums">{waitingCount}</p>
		<p class="text-xs text-ink-muted">Waiting in Line</p>
	</div>
</section>
