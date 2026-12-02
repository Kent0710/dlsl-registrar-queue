<script lang="ts">
	import QRCode from 'qrcode';
	import { cubicOut } from 'svelte/easing';
	import { fade, fly } from 'svelte/transition';
	import Button from '$lib/components/ui/Button.svelte';

	interface Props {
		ticket: { ticketCode: string; studentName: string } | null;
		onClose: () => void;
	}

	let { ticket, onClose }: Props = $props();

	let qrSvg = $state<string>('');

	const trackingUrl = $derived(
		ticket
			? typeof window !== 'undefined'
				? `${window.location.origin}/?ticket=${encodeURIComponent(ticket.ticketCode)}`
				: `/?ticket=${encodeURIComponent(ticket.ticketCode)}`
			: ''
	);

	$effect(() => {
		if (!ticket || !trackingUrl) {
			qrSvg = '';
			return;
		}
		void QRCode.toString(trackingUrl, {
			type: 'svg',
			margin: 1,
			width: 192,
			color: {
				dark: '#111814',
				light: '#FFFFFF'
			}
		}).then((svg) => {
			qrSvg = svg;
		});
	});

	function handleKeydown(event: KeyboardEvent) {
		if (ticket && event.key === 'Escape') {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if ticket}
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="issued-ticket-title"
		class="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
	>
		<button
			type="button"
			aria-label="Close modal"
			onclick={onClose}
			transition:fade={{ duration: 180, easing: cubicOut }}
			class="fixed inset-0 cursor-default bg-ink/40 backdrop-blur-xs"
		></button>

		<div
			in:fly={{ y: 20, duration: 240, easing: cubicOut, opacity: 0 }}
			out:fly={{ y: 16, duration: 180, easing: cubicOut, opacity: 0 }}
			class="relative z-10 w-full max-w-sm rounded-2xl border border-line bg-surface p-6 text-center shadow-lg"
		>
			<p class="text-sm font-medium text-primary">
				Queue Number Issued
			</p>
			<h2
				id="issued-ticket-title"
				class="mt-2 text-6xl font-bold tracking-tight text-ink tabular-nums"
			>
				{ticket.ticketCode}
			</h2>
			<p class="mt-1 text-sm font-medium text-ink-secondary">
				{ticket.studentName}
			</p>

			<div
				class="my-5 flex flex-col items-center gap-2 rounded-xl border border-line bg-surface-subtle p-4"
			>
				{#if qrSvg}
					<div class="overflow-hidden rounded-lg bg-white p-2">
						{@html qrSvg}
					</div>
				{/if}
				<p class="text-xs text-ink-muted">
					Have the student scan this code or enter {ticket.ticketCode} on the live queue board.
				</p>
			</div>

			<Button variant="primary" fullWidth onclick={onClose}>
				Done
			</Button>
		</div>
	</div>
{/if}
