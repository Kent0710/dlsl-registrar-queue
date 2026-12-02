<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import type { TrackedTicketSummary } from '$lib/utils/queue';
	import { formatTicketCode, ticketLookupSchema } from '$lib/validation/queue';

	interface Props {
		trackedNumber: number | null;
		summary: TrackedTicketSummary | null;
		soundEnabled: boolean;
		onTrack: (queueNumber: number) => void;
		onClear: () => void;
		onToggleSound: () => void;
		onViewLiveQueue?: () => void;
	}

	let {
		trackedNumber,
		summary,
		soundEnabled,
		onTrack,
		onClear,
		onToggleSound,
		onViewLiveQueue
	}: Props = $props();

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
	class="flex flex-1 flex-col items-center justify-between gap-8 transition-all duration-200 {summary?.isServing
		? 'animate-call-ring rounded-2xl border border-primary bg-primary p-6 text-primary-ink sm:p-8'
		: 'py-4'}"
>
	{#if trackedNumber === null}
		<div class="my-auto flex w-full max-w-md flex-col gap-6">
			<div class="flex flex-col gap-2 text-center">
				<h1 id="track-ticket-heading" class="text-2xl font-semibold tracking-tight text-ink">
					Track Your Queue Number
				</h1>
				<p class="text-sm text-ink-secondary">
					Enter the number issued at the Information Desk to receive real-time alerts when it is
					your turn.
				</p>
			</div>

			<form onsubmit={handleSubmit} class="flex flex-col gap-4">
				<div class="flex flex-col gap-2">
					<label
						for="ticket-number-input"
						class="text-sm font-medium text-ink-secondary"
					>
						Queue Number
					</label>
					<input
						id="ticket-number-input"
						type="text"
						inputmode="numeric"
						autocomplete="off"
						placeholder="14"
						bind:value={inputValue}
						aria-invalid={validationError ? 'true' : undefined}
						aria-describedby={validationError ? 'ticket-number-error' : undefined}
						class="min-h-16 w-full rounded-xl border bg-canvas px-4 py-4 text-center text-3xl font-semibold text-ink tabular-nums placeholder:text-ink-muted/50 transition-colors duration-150 focus:border-primary focus:bg-surface focus:outline-none {validationError
							? 'border-danger'
							: 'border-line-strong hover:border-primary'}"
					/>
					{#if validationError}
						<p id="ticket-number-error" class="text-xs text-danger" role="alert">
							{validationError}
						</p>
					{/if}
				</div>

				<Button type="submit" variant="primary" size="lg" fullWidth>
					Track Number
				</Button>
			</form>
		</div>
	{:else if summary?.isServing}
		<div class="my-auto flex flex-col gap-5 py-4 text-center">
			<p class="text-sm font-medium opacity-90">
				Your Number Is Now Being Called
			</p>
			<p class="text-8xl leading-none font-bold tracking-tight tabular-nums sm:text-9xl">
				{summary.ticket.queue_number}
			</p>
			<p class="text-base font-medium">
				{#if summary.ticket.serving_window}
					Please proceed to Window {summary.ticket.serving_window} now.
				{:else}
					Please proceed to the Registrar Window now.
				{/if}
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
					Change Number
				</button>
			</div>
		</div>
	{:else}
		<div class="my-auto flex flex-col items-center gap-6 py-4 text-center">
			<div class="flex flex-col items-center gap-3">
				<p class="text-sm font-medium text-ink-muted">
					Tracking Number
				</p>
				<p class="text-8xl leading-none font-bold tracking-tight text-primary tabular-nums sm:text-9xl">
					{summary ? summary.ticket.queue_number : formatTicketCode(trackedNumber)}
				</p>
			</div>

			{#if !summary}
				<p class="max-w-md text-sm text-ink-secondary">
					Number {formatTicketCode(trackedNumber)} isn't in line yet. Please wait for the
					Information Desk to log your number or double-check with the staff.
				</p>
			{:else if summary.isNext}
				<div class="flex max-w-md flex-col gap-1">
					<p class="text-sm font-semibold text-primary">
						You are next in line
					</p>
					<p class="text-sm text-ink-secondary">
						Please stay near the Registrar Window. Your device will alert you once called.
					</p>
				</div>
			{:else if summary.isDone}
				<div class="flex max-w-md flex-col gap-1">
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
				<div class="flex flex-col items-center gap-1">
					<p class="text-sm text-ink-secondary">
						{summary.aheadCount} {summary.aheadCount === 1 ? 'person' : 'people'} ahead of you in the
						waiting line.
					</p>
					<p class="text-xs font-medium text-ink-muted">
						Waiting
					</p>
				</div>
			{/if}

			<div class="flex flex-wrap items-center justify-center gap-3 pt-1">
				<Button variant="secondary" size="sm" onclick={onToggleSound}>
					Sound: {soundEnabled ? 'On' : 'Off'}
				</Button>
				<Button variant="ghost" size="sm" onclick={onClear}>
					Change
				</Button>
			</div>
		</div>
	{/if}

	{#if onViewLiveQueue}
		<div class="flex w-full max-w-md justify-center pt-2">
			<Button
				variant={summary?.isServing ? 'secondary' : 'primary'}
				size="lg"
				fullWidth
				onclick={onViewLiveQueue}
			>
				See Live Queue
			</Button>
		</div>
	{/if}
</section>
