<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/ui/Button.svelte';
	import type { AdminQueueTicket } from '$lib/database.types';
	import { formatManilaTime } from '$lib/utils/queue';

	interface Props {
		serving: AdminQueueTicket | null;
		waiting: AdminQueueTicket[];
		completedCount: number;
		onShowTicket: (ticket: AdminQueueTicket) => void;
	}

	let { serving, waiting, completedCount, onShowTicket }: Props = $props();
	let busyAction = $state<string | null>(null);

	function withBusy(key: string) {
		return () => {
			busyAction = key;
			return async ({ update }: { update: () => Promise<void> }) => {
				busyAction = null;
				await update();
			};
		};
	}
</script>

<div class="flex flex-col gap-5">
	<!-- Active Serving Control Card -->
	<section
		aria-labelledby="admin-serving-heading"
		class="rounded-2xl border border-line bg-surface p-5 sm:p-6"
	>
		<div class="flex items-center justify-between gap-3 border-b border-line pb-4">
			<h2
				id="admin-serving-heading"
				class="text-xs font-semibold tracking-widest text-ink-muted uppercase"
			>
				Currently Serving
			</h2>
			<p class="font-mono text-xs text-ink-muted tabular-nums">
				{waiting.length} waiting &middot; {completedCount} completed
			</p>
		</div>

		{#if serving}
			<div class="flex flex-col gap-5 pt-5">
				<div class="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
					<div>
						<p class="font-mono text-5xl font-bold tracking-tight text-primary tabular-nums">
							{serving.ticket_code}
						</p>
						<p class="mt-1 text-lg font-semibold text-ink">
							{serving.student_name}
						</p>
					</div>
					<p class="text-xs text-ink-muted">
						Called {formatManilaTime(serving.last_called_at)} &middot; Alert #{serving.call_count}
					</p>
				</div>

				<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
					<form method="POST" action="?/callNext" use:enhance={withBusy('callNext')}>
						<Button
							type="submit"
							variant="primary"
							fullWidth
							loading={busyAction === 'callNext'}
							disabled={waiting.length === 0}
						>
							{waiting.length > 0 ? 'Complete & Call Next' : 'No Waiting Students'}
						</Button>
					</form>

					<form method="POST" action="?/recall" use:enhance={withBusy('recall')}>
						<input type="hidden" name="ticketId" value={serving.id} />
						<Button
							type="submit"
							variant="secondary"
							fullWidth
							loading={busyAction === 'recall'}
						>
							Recall / Alert Again
						</Button>
					</form>

					<form method="POST" action="?/complete" use:enhance={withBusy('complete')}>
						<input type="hidden" name="ticketId" value={serving.id} />
						<Button
							type="submit"
							variant="secondary"
							fullWidth
							loading={busyAction === 'complete'}
						>
							Mark Completed
						</Button>
					</form>

					<form method="POST" action="?/noShow" use:enhance={withBusy('noShow')}>
						<input type="hidden" name="ticketId" value={serving.id} />
						<Button
							type="submit"
							variant="ghost"
							fullWidth
							loading={busyAction === 'noShow'}
							class="text-danger hover:bg-danger-subtle hover:text-danger"
						>
							Mark No-Show
						</Button>
					</form>
				</div>
			</div>
		{:else}
			<div class="flex flex-col items-center gap-4 py-6 text-center">
				<p class="text-sm text-ink-muted">
					No student is currently being served.
				</p>
				<form method="POST" action="?/callNext" use:enhance={withBusy('callNext')}>
					<Button
						type="submit"
						variant="primary"
						size="lg"
						loading={busyAction === 'callNext'}
						disabled={waiting.length === 0}
					>
						{waiting.length > 0 ? 'Call Next Student' : 'Queue Is Empty'}
					</Button>
				</form>
			</div>
		{/if}
	</section>

	<!-- Waiting Queue List (Admin-Only PII View) -->
	<section
		aria-labelledby="admin-waiting-heading"
		class="rounded-2xl border border-line bg-surface p-5 sm:p-6"
	>
		<div class="flex items-center justify-between gap-3 border-b border-line pb-4">
			<h2
				id="admin-waiting-heading"
				class="text-xs font-semibold tracking-widest text-ink-muted uppercase"
			>
				Waiting Queue
			</h2>
			<p class="font-mono text-xs text-ink-muted tabular-nums">
				{waiting.length} in line
			</p>
		</div>

		{#if waiting.length === 0}
			<p class="py-8 text-center text-sm text-ink-muted">
				Waiting line is clear.
			</p>
		{:else}
			<ul class="divide-y divide-line">
				{#each waiting as ticket (ticket.id)}
					<li class="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
						<div class="flex items-baseline gap-3.5">
							<span class="font-mono text-xl font-bold text-ink tabular-nums">
								{ticket.ticket_code}
							</span>
							<div class="flex flex-col">
								<span class="text-sm font-medium text-ink">
									{ticket.student_name}
								</span>
								<span class="text-xs text-ink-muted">
									Queued at {formatManilaTime(ticket.created_at)}
								</span>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2">
							<Button variant="ghost" size="sm" onclick={() => onShowTicket(ticket)}>
								Show ID
							</Button>

							<form
								method="POST"
								action="?/serveSpecific"
								use:enhance={withBusy(`serve-${ticket.id}`)}
							>
								<input type="hidden" name="ticketId" value={ticket.id} />
								<Button
									type="submit"
									variant="secondary"
									size="sm"
									loading={busyAction === `serve-${ticket.id}`}
								>
									Call Now
								</Button>
							</form>

							<form
								method="POST"
								action="?/cancel"
								use:enhance={withBusy(`cancel-${ticket.id}`)}
							>
								<input type="hidden" name="ticketId" value={ticket.id} />
								<Button
									type="submit"
									variant="ghost"
									size="sm"
									loading={busyAction === `cancel-${ticket.id}`}
									class="text-danger hover:bg-danger-subtle hover:text-danger"
								>
									Remove
								</Button>
							</form>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
