<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import type { TrackedTicketSummary } from '$lib/utils/queue';
	import { formatTicketCode, ticketLookupSchema } from '$lib/validation/queue';

	interface Props {
		trackedNumber: number | null;
		summary: TrackedTicketSummary | null;
		soundEnabled: boolean;
		onTrack: (queueNumber: number) => void;
		onClear: () => void;
		onToggleSound: () => void;
	}

	let { trackedNumber, summary, soundEnabled, onTrack, onClear, onToggleSound }: Props = $props();

	let inputValue = $state('');
	let validationError = $state<string | null>(null);

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const parsed = ticketLookupSchema.safeParse(inputValue);
		if (!parsed.success) {
			validationError = parsed.error.issues[0]?.message ?? 'Invalid queue number.';
			return;
		}
		validationError = null;
		onTrack(parsed.data);
		inputValue = '';
	}
</script>

<section
	aria-labelledby="track-ticket-heading"
	class="rounded-2xl border transition-all duration-200 {summary?.isServing
		? 'animate-call-ring border-primary bg-primary text-primary-ink p-6 sm:p-8'
		: 'border-line bg-surface p-5 sm:p-6'}"
>
	{#if trackedNumber === null}
		<div class="flex flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h2 id="track-ticket-heading" class="text-base font-semibold tracking-tight text-ink">
					Track Your Queue Number
				</h2>
				<p class="text-sm text-ink-secondary">
					Enter the number issued at the Information Desk to get notified in real time when it is
					your turn.
				</p>
			</div>

			<form onsubmit={handleSubmit} class="flex flex-col gap-3 sm:flex-row sm:items-end">
				<div class="flex-1">
					<Input
						id="ticket-number-input"
						label="Queue Number"
						inputmode="numeric"
						autocomplete="off"
						placeholder="e.g. 014"
						bind:value={inputValue}
						error={validationError}
					/>
				</div>
				<Button type="submit" variant="primary" class="sm:mb-0">
					Track Number
				</Button>
			</form>
		</div>
	{:else if summary?.isServing}
		<div class="animate-ticket-enter flex flex-col gap-5 text-center">
			<p class="text-xs font-semibold tracking-widest uppercase opacity-90">
				Your Number Is Now Being Called
			</p>
			<p class="font-mono text-6xl font-bold tracking-tight tabular-nums sm:text-7xl">
				{summary.ticket.ticket_code}
			</p>
			<p class="text-base font-medium">
				Please proceed to the Registrar Window now.
			</p>
			<div class="flex flex-wrap items-center justify-center gap-3 pt-2">
				<button
					type="button"
					onclick={onToggleSound}
					class="min-h-10 cursor-pointer rounded-xl border border-current/30 px-4 text-xs font-medium transition-opacity hover:opacity-80"
				>
					Sound Alert: {soundEnabled ? 'On' : 'Off'}
				</button>
				<button
					type="button"
					onclick={onClear}
					class="min-h-10 cursor-pointer rounded-xl border border-current/30 px-4 text-xs font-medium transition-opacity hover:opacity-80"
				>
					Stop Tracking
				</button>
			</div>
		</div>
	{:else}
		<div class="flex flex-col gap-4">
			<div class="flex items-start justify-between gap-3 border-b border-line pb-3">
				<div>
					<p class="text-xs font-semibold tracking-widest text-ink-muted uppercase">
						Your Queue Number
					</p>
					<p class="mt-1 font-mono text-4xl font-bold tracking-tight text-ink tabular-nums">
						{summary ? summary.ticket.ticket_code : formatTicketCode(trackedNumber)}
					</p>
				</div>
				<div class="flex items-center gap-2">
					<Button variant="secondary" size="sm" onclick={onToggleSound}>
						Sound: {soundEnabled ? 'On' : 'Off'}
					</Button>
					<Button variant="ghost" size="sm" onclick={onClear}>
						Change
					</Button>
				</div>
			</div>

			{#if !summary}
				<p class="text-sm text-ink-secondary">
					Ticket {formatTicketCode(trackedNumber)} is not in today's active queue yet. Confirm your
					number with the Information Desk.
				</p>
			{:else if summary.isNext}
				<div class="flex flex-col gap-1">
					<p class="text-sm font-semibold text-primary">
						You are next in line
					</p>
					<p class="text-sm text-ink-secondary">
						Please stay near the Registrar Window. Your device will alert you once called.
					</p>
				</div>
			{:else if summary.isDone}
				<div class="flex flex-col gap-1">
					<p class="text-sm font-semibold text-ink">
						{#if summary.ticket.status === 'completed'}
							Service completed
						{:else if summary.ticket.status === 'no_show'}
							Marked as no-show
						{:else}
							Ticket cancelled
						{/if}
					</p>
					<p class="text-sm text-ink-secondary">
						If you still need assistance, please approach the Information Desk.
					</p>
				</div>
			{:else}
				<div class="flex items-baseline justify-between gap-4">
					<p class="text-sm text-ink-secondary">
						{summary.aheadCount} {summary.aheadCount === 1 ? 'person' : 'people'} ahead of you in the
						waiting line.
					</p>
					<p class="text-xs font-medium text-ink-muted">
						Waiting
					</p>
				</div>
			{/if}
		</div>
	{/if}
</section>
