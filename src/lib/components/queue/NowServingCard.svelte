<script lang="ts">
	import type { PublicQueueTicket } from '$lib/database.types';
	import { formatManilaTime } from '$lib/utils/queue';

	interface Props {
		serving: PublicQueueTicket | null;
		waitingCount: number;
		completedCount: number;
		isConnected: boolean;
	}

	let { serving, waitingCount, completedCount, isConnected }: Props = $props();
</script>

<section
	aria-labelledby="now-serving-heading"
	class="rounded-2xl border border-line bg-surface p-6 transition-colors duration-200 sm:p-8"
>
	<div class="flex items-center justify-between gap-3 border-b border-line pb-4">
		<h1
			id="now-serving-heading"
			class="text-xs font-semibold tracking-widest text-ink-muted uppercase"
		>
			Now Serving
		</h1>
		<p class="text-xs font-medium text-ink-muted">
			{isConnected ? 'Live updates active' : 'Reconnecting'}
		</p>
	</div>

	<div class="flex flex-col items-center justify-center py-8 text-center sm:py-10">
		{#if serving}
			{#key `${serving.id}-${serving.call_count}`}
				<div class="animate-ticket-enter flex flex-col items-center gap-2">
					<p
						class="font-mono text-6xl font-bold tracking-tight text-primary tabular-nums sm:text-7xl"
					>
						{serving.ticket_code}
					</p>
					<p class="text-sm text-ink-secondary">
						Proceed to the Registrar Window
					</p>
					{#if serving.last_called_at}
						<p class="text-xs text-ink-muted">
							Called at {formatManilaTime(serving.last_called_at)}
							{#if serving.call_count > 1}
								&middot; Call #{serving.call_count}
							{/if}
						</p>
					{/if}
				</div>
			{/key}
		{:else}
			<div class="flex flex-col items-center gap-2">
				<p class="font-mono text-5xl font-semibold tracking-tight text-ink-muted tabular-nums">
					---
				</p>
				<p class="text-sm text-ink-muted">
					No active number being served right now
				</p>
			</div>
		{/if}
	</div>

	<div class="grid grid-cols-2 divide-x divide-line border-t border-line pt-4 text-center">
		<div class="px-2">
			<p class="font-mono text-xl font-semibold text-ink tabular-nums">{waitingCount}</p>
			<p class="text-xs text-ink-muted">Waiting</p>
		</div>
		<div class="px-2">
			<p class="font-mono text-xl font-semibold text-ink tabular-nums">{completedCount}</p>
			<p class="text-xs text-ink-muted">Served Today</p>
		</div>
	</div>
</section>
