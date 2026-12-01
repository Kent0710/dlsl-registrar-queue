<script lang="ts">
	import QRCode from 'qrcode';
	import Button from '$lib/components/ui/Button.svelte';

	interface Props {
		ticketCode: string;
		studentName: string;
		onClose: () => void;
	}

	let { ticketCode, studentName, onClose }: Props = $props();

	let qrSvg = $state<string>('');
	let copied = $state(false);

	const trackingUrl = $derived(
		typeof window !== 'undefined'
			? `${window.location.origin}/?ticket=${encodeURIComponent(ticketCode)}`
			: `/?ticket=${encodeURIComponent(ticketCode)}`
	);

	$effect(() => {
		const url = trackingUrl;
		void QRCode.toString(url, {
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

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(trackingUrl);
			copied = true;
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			// Ignore clipboard failures in restricted contexts
		}
	}
</script>

<div
	role="dialog"
	aria-modal="true"
	aria-labelledby="issued-ticket-title"
	class="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 backdrop-blur-xs sm:items-center"
>
	<div
		class="animate-sheet-enter w-full max-w-sm rounded-2xl border border-line bg-surface p-6 text-center shadow-lg"
	>
		<p class="text-xs font-semibold tracking-widest text-primary uppercase">
			Queue Number Issued
		</p>
		<h2
			id="issued-ticket-title"
			class="mt-2 font-mono text-6xl font-bold tracking-tight text-ink tabular-nums"
		>
			{ticketCode}
		</h2>
		<p class="mt-1 text-sm font-medium text-ink-secondary">
			{studentName}
		</p>

		<div class="my-5 flex flex-col items-center gap-2 rounded-xl border border-line bg-surface-subtle p-4">
			{#if qrSvg}
				<div class="overflow-hidden rounded-lg bg-white p-2">
					{@html qrSvg}
				</div>
			{/if}
			<p class="text-xs text-ink-muted">
				Have the student scan this code or enter {ticketCode} on the live queue board.
			</p>
		</div>

		<div class="flex flex-col gap-2">
			<Button variant="primary" fullWidth onclick={onClose}>
				Done
			</Button>
			<Button variant="secondary" fullWidth onclick={copyLink}>
				{copied ? 'Tracking Link Copied' : 'Copy Tracking Link'}
			</Button>
		</div>
	</div>
</div>
