<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import type { RegistrarStatusRow, RegistrarSystemMode } from '$lib/database.types';
	import { formatManilaTime } from '$lib/utils/queue';

	type RollbackFn = (errorMessage?: string) => void;

	interface Props {
		systemStatus: RegistrarStatusRow;
		onOptimisticStatus: (mode: RegistrarSystemMode, noticeMessage: string) => RollbackFn;
	}

	let { systemStatus, onOptimisticStatus }: Props = $props();

	let noticeInput = $state('');

	$effect(() => {
		noticeInput = systemStatus.notice_message;
	});

	const noticeUnchanged = $derived(noticeInput.trim() === systemStatus.notice_message);

	const modeLabels: Record<RegistrarSystemMode, string> = {
		open: 'Open',
		lunch_break: 'Lunch Break',
		closed: 'Closed'
	};

	const modeDescriptions: Record<RegistrarSystemMode, string> = {
		open: 'Students can view the live queue and track their numbers.',
		lunch_break: 'Students see a Lunch Break notice instead of the live queue.',
		closed: 'Students see a Registrar Closed notice for the rest of the day.'
	};

	function withOptimistic(mode: RegistrarSystemMode) {
		return () => {
			const rollback = onOptimisticStatus(mode, noticeInput.trim());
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
							: 'Unable to update system status.';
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

<section aria-labelledby="system-status-heading" class="flex flex-col gap-6 py-1">
	<div class="flex flex-col gap-1 border-b border-line pb-4">
		<p class="text-sm font-medium text-primary">System Status</p>
		<h1 id="system-status-heading" class="text-lg font-semibold tracking-tight text-ink">
			Registrar Availability
		</h1>
		<p class="text-sm text-ink-secondary">
			Control what students see on the live queue board during lunch breaks or after office hours.
		</p>
	</div>

	<div class="flex flex-col gap-1 border-b border-line pb-5">
		<p class="text-xs text-ink-muted">Current Status</p>
		<p class="text-2xl font-semibold text-ink">
			{modeLabels[systemStatus.mode]}
		</p>
		<p class="text-sm text-ink-secondary">
			{modeDescriptions[systemStatus.mode]}
		</p>
		{#if systemStatus.updated_at}
			<p class="mt-1 text-xs text-ink-muted">
				Updated {formatManilaTime(systemStatus.updated_at)}
			</p>
		{/if}
	</div>

	<Input
		id="system-notice-input"
		label="Optional Notice Message for Students"
		placeholder="e.g. Registrar will resume at 1:00 PM."
		maxlength={200}
		bind:value={noticeInput}
		hint="Leave blank to use the default message for the selected status."
	/>

	<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
		<form method="POST" action="?/setSystemStatus" use:enhance={withOptimistic('open')}>
			<input type="hidden" name="mode" value="open" />
			<input type="hidden" name="noticeMessage" value={noticeInput} />
			<Button
				type="submit"
				variant={systemStatus.mode === 'open' ? 'primary' : 'secondary'}
				fullWidth
				disabled={systemStatus.mode === 'open' && noticeUnchanged}
			>
				Open System
			</Button>
		</form>

		<form method="POST" action="?/setSystemStatus" use:enhance={withOptimistic('lunch_break')}>
			<input type="hidden" name="mode" value="lunch_break" />
			<input type="hidden" name="noticeMessage" value={noticeInput} />
			<Button
				type="submit"
				variant={systemStatus.mode === 'lunch_break' ? 'primary' : 'secondary'}
				fullWidth
				disabled={systemStatus.mode === 'lunch_break' && noticeUnchanged}
			>
				Lunch Break
			</Button>
		</form>

		<form method="POST" action="?/setSystemStatus" use:enhance={withOptimistic('closed')}>
			<input type="hidden" name="mode" value="closed" />
			<input type="hidden" name="noticeMessage" value={noticeInput} />
			<Button
				type="submit"
				variant={systemStatus.mode === 'closed' ? 'danger' : 'secondary'}
				fullWidth
				disabled={systemStatus.mode === 'closed' && noticeUnchanged}
				class={systemStatus.mode === 'closed' ? '' : 'text-danger hover:bg-danger-subtle hover:text-danger'}
			>
				Close Registrar
			</Button>
		</form>
	</div>
</section>
