<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';

	interface Props {
		error?: string | null;
		onIssued?: (payload: { ticketCode: string; studentName: string }) => void;
	}

	let { error = null, onIssued }: Props = $props();

	let studentName = $state('');
	let submitting = $state(false);
</script>

<section
	aria-labelledby="info-desk-heading"
	class="rounded-2xl border border-line bg-surface p-5 sm:p-6"
>
	<div class="flex flex-col gap-1 border-b border-line pb-4">
		<p class="text-xs font-semibold tracking-widest text-primary uppercase">
			Information Desk
		</p>
		<h1 id="info-desk-heading" class="text-lg font-semibold tracking-tight text-ink">
			Issue New Queue Number
		</h1>
		<p class="text-sm text-ink-secondary">
			Enter the student's name to generate a queue number. Names remain private to registrar staff.
		</p>
	</div>

	<form
		method="POST"
		action="?/enqueue"
		use:enhance={() => {
			submitting = true;
			return async ({ result, update }) => {
				submitting = false;
				await update();
				if (result.type === 'success' && result.data) {
					const issued = result.data.issued as
						| { ticketCode: string; studentName: string }
						| undefined;
					if (issued) {
						studentName = '';
						onIssued?.(issued);
					}
				}
			};
		}}
		class="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end"
	>
		<div class="flex-1">
			<Input
				id="student-name-input"
				name="studentName"
				label="Student Full Name"
				autocomplete="off"
				placeholder="Dela Cruz, Juan"
				bind:value={studentName}
				{error}
				required
			/>
		</div>
		<Button type="submit" variant="primary" loading={submitting}>
			Issue Number
		</Button>
	</form>
</section>
