<script lang="ts">
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';
	import { dismissToast, getToasts, type ToastTone } from '$lib/stores/toast.svelte';

	const toasts = $derived(getToasts());

	const accentBorder: Record<ToastTone, string> = {
		neutral: 'border-line-strong',
		success: 'border-primary',
		warning: 'border-danger'
	};
</script>

<div
	aria-live="polite"
	aria-atomic="true"
	class="pointer-events-none fixed inset-x-0 bottom-5 z-50 mx-auto flex w-full max-w-md flex-col gap-2.5 px-4"
>
	{#each toasts as toast (toast.id)}
		<div
			role="status"
			animate:flip={{ duration: 220, easing: cubicOut }}
			in:fly={{ y: 28, duration: 280, easing: cubicOut, opacity: 0 }}
			out:fly={{ y: 20, duration: 220, easing: cubicOut, opacity: 0 }}
			class="pointer-events-auto flex items-start justify-between gap-3 rounded-xl border bg-surface-elevated p-4 shadow-lg {accentBorder[
				toast.tone
			]}"
		>
			<div class="flex flex-col gap-0.5">
				<p class="text-sm font-semibold text-ink">{toast.title}</p>
				{#if toast.description}
					<p class="text-xs leading-relaxed text-ink-secondary">{toast.description}</p>
				{/if}
			</div>
			<button
				type="button"
				onclick={() => dismissToast(toast.id)}
				aria-label="Dismiss notification"
				class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
			>
				Close
			</button>
		</div>
	{/each}
</div>
