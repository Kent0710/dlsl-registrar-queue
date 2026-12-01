<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import AdminQueueList from '$lib/components/admin/AdminQueueList.svelte';
	import InfoDeskForm from '$lib/components/admin/InfoDeskForm.svelte';
	import IssuedTicketModal from '$lib/components/admin/IssuedTicketModal.svelte';
	import type { AdminQueueTicket } from '$lib/database.types';
	import { getSupabaseBrowserClient } from '$lib/supabase';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();

	let activeModal = $state<{ ticketCode: string; studentName: string } | null>(null);

	const serving = $derived(data.tickets.find((t) => t.status === 'serving') ?? null);
	const waiting = $derived(
		data.tickets
			.filter((t) => t.status === 'waiting')
			.sort((a, b) => a.queue_number - b.queue_number)
	);
	const completedCount = $derived(
		data.tickets.filter((t) => t.status === 'completed').length
	);

	function handleIssued(payload: { ticketCode: string; studentName: string }) {
		activeModal = payload;
	}

	function handleShowTicket(ticket: AdminQueueTicket) {
		activeModal = {
			ticketCode: ticket.ticket_code,
			studentName: ticket.student_name
		};
	}

	onMount(() => {
		const supabase = getSupabaseBrowserClient();
		const channel = supabase
			.channel(`admin-queue-${data.today}`)
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'queue_tickets'
				},
				() => {
					void invalidateAll();
				}
			)
			.subscribe();

		return () => {
			void supabase.removeChannel(channel);
		};
	});
</script>

<svelte:head>
	<title>Admin Console &middot; DLSL Registrar Queue</title>
</svelte:head>

<div class="flex flex-col gap-5">
	{#if data.loadError || form?.actionError}
		<div class="rounded-xl border border-danger bg-danger-subtle p-4 text-sm text-danger" role="alert">
			{data.loadError ?? form?.actionError}
		</div>
	{/if}

	<InfoDeskForm error={form?.enqueueError ?? null} onIssued={handleIssued} />

	<AdminQueueList
		{serving}
		{waiting}
		{completedCount}
		onShowTicket={handleShowTicket}
	/>
</div>

{#if activeModal}
	<IssuedTicketModal
		ticketCode={activeModal.ticketCode}
		studentName={activeModal.studentName}
		onClose={() => (activeModal = null)}
	/>
{/if}
