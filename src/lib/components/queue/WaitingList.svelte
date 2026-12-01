<script lang="ts">
	import type { PublicQueueTicket } from '$lib/database.types';

	interface Props {
		waiting: PublicQueueTicket[];
		trackedNumber: number | null;
	}

	let { waiting, trackedNumber }: Props = $props();
</script>

<section
	aria-labelledby="waiting-list-heading"
	class="rounded-2xl border border-line bg-surface p-5 sm:p-6"
>
	<div class="flex items-center justify-between gap-3 border-b border-line pb-3">
		<h2 id="waiting-list-heading" class="text-xs font-semibold tracking-widest text-ink-muted uppercase">
			Up Next in Line
		</h2>
		<p class="font-mono text-xs text-ink-muted tabular-nums">
			{waiting.length} total
		</p>
	</div>

	{#if waiting.length === 0}
		<p class="py-6 text-center text-sm text-ink-muted">
			No students currently waiting in the queue.
		</p>
	{:else}
		<ol class="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
			{#each waiting as ticket, index (ticket.id)}
				{@const isTracked = trackedNumber === ticket.queue_number}
				<li
					class="flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition-colors duration-150 {isTracked
						? 'border-primary bg-primary-subtle text-primary'
						: 'border-line bg-surface-subtle text-ink'}"
				>
					<span class="font-mono text-lg font-semibold tabular-nums">
						{ticket.ticket_code}
					</span>
					<span class="mt-0.5 text-xs text-ink-muted">
						{isTracked ? 'Yours' : index === 0 ? 'Next' : `#${index + 1}`}
					</span>
				</li>
			{/each}
		</ol>
	{/if}

	<p class="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
		Student names are hidden from the public board in compliance with the Data Privacy Act.
	</p>
</section>
