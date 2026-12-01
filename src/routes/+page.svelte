<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import NowServingCard from '$lib/components/queue/NowServingCard.svelte';
	import TicketTracker from '$lib/components/queue/TicketTracker.svelte';
	import WaitingList from '$lib/components/queue/WaitingList.svelte';
	import type { PublicQueueTicket } from '$lib/database.types';
	import { getSupabaseBrowserClient } from '$lib/supabase';
	import { triggerStudentCallAlert, unlockAudioAlert } from '$lib/utils/alerts';
	import { getQueueSnapshot, getTrackedTicketSummary } from '$lib/utils/queue';
	import { ticketLookupSchema } from '$lib/validation/queue';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	let tickets = $state<PublicQueueTicket[]>([]);
	let isConnected = $state(false);
	let trackedNumber = $state<number | null>(null);
	let soundEnabled = $state(true);
	let lastAlertSignature = $state<string | null>(null);

	$effect(() => {
		tickets = data.initialTickets;
	});

	const storageKey = $derived(`dlsl-tracked-ticket:${data.today}`);
	const snapshot = $derived(getQueueSnapshot(tickets));
	const trackedSummary = $derived(getTrackedTicketSummary(tickets, trackedNumber));

	function persistTrackedNumber(num: number | null) {
		trackedNumber = num;
		try {
			if (num === null) {
				localStorage.removeItem(storageKey);
			} else {
				localStorage.setItem(storageKey, String(num));
			}
		} catch {
			// Ignore storage quota or private-mode restrictions
		}
	}

	function handleTrack(queueNumber: number) {
		unlockAudioAlert();
		persistTrackedNumber(queueNumber);
	}

	function handleClearTrack() {
		lastAlertSignature = null;
		persistTrackedNumber(null);
	}

	function handleToggleSound() {
		soundEnabled = !soundEnabled;
		if (soundEnabled) {
			unlockAudioAlert();
		}
	}

	function upsertTicket(incoming: PublicQueueTicket) {
		if (incoming.service_date !== data.today) return;
		const existingIndex = tickets.findIndex((t) => t.id === incoming.id);
		if (existingIndex >= 0) {
			const next = [...tickets];
			next[existingIndex] = incoming;
			tickets = next;
		} else {
			tickets = [...tickets, incoming].sort((a, b) => a.queue_number - b.queue_number);
		}
	}

	function removeTicket(id: string) {
		tickets = tickets.filter((t) => t.id !== id);
	}

	async function resyncQueue() {
		const supabase = getSupabaseBrowserClient();
		const { data: fresh } = await supabase
			.from('queue_tickets')
			.select(
				'id, service_date, queue_number, ticket_code, status, call_count, last_called_at, created_at, updated_at, completed_at'
			)
			.eq('service_date', data.today)
			.order('queue_number', { ascending: true });

		if (fresh) {
			tickets = fresh as PublicQueueTicket[];
		}
	}

	$effect(() => {
		if (!trackedSummary || !trackedSummary.isServing) return;
		const signature = `${trackedSummary.ticket.id}:${trackedSummary.ticket.call_count}:${trackedSummary.ticket.last_called_at ?? ''}`;
		if (lastAlertSignature !== signature) {
			lastAlertSignature = signature;
			triggerStudentCallAlert(soundEnabled);
		}
	});

	onMount(() => {
		const urlParam = page.url.searchParams.get('ticket');
		if (urlParam) {
			const parsed = ticketLookupSchema.safeParse(urlParam);
			if (parsed.success) {
				persistTrackedNumber(parsed.data);
			}
		} else {
			try {
				const saved = localStorage.getItem(storageKey);
				if (saved) {
					const parsed = ticketLookupSchema.safeParse(saved);
					if (parsed.success) {
						trackedNumber = parsed.data;
					}
				}
			} catch {
				// Ignore storage access errors
			}
		}

		const supabase = getSupabaseBrowserClient();
		const channel = supabase
			.channel(`registrar-queue-${data.today}`)
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'queue_tickets'
				},
				(payload) => {
					if (payload.eventType === 'DELETE') {
						const oldRecord = payload.old as { id?: string };
						if (oldRecord.id) removeTicket(oldRecord.id);
						return;
					}
					const nextRecord = payload.new as PublicQueueTicket;
					if (nextRecord?.id) {
						upsertTicket(nextRecord);
					}
				}
			)
			.subscribe((status) => {
				isConnected = status === 'SUBSCRIBED';
			});

		const handleVisibility = () => {
			if (document.visibilityState === 'visible') {
				void resyncQueue();
			}
		};
		document.addEventListener('visibilitychange', handleVisibility);

		return () => {
			document.removeEventListener('visibilitychange', handleVisibility);
			void supabase.removeChannel(channel);
		};
	});
</script>

<svelte:head>
	<title>DLSL Registrar Live Queue</title>
	<meta
		name="description"
		content="Real-time enrollment queueing board for the De La Salle Lipa Registrar Office."
	/>
</svelte:head>

<div class="mx-auto flex max-w-lg flex-col gap-5">
	{#if data.loadError}
		<div class="rounded-xl border border-danger bg-danger-subtle p-4 text-sm text-danger" role="alert">
			{data.loadError}
		</div>
	{/if}

	<NowServingCard
		serving={snapshot.serving}
		waitingCount={snapshot.waiting.length}
		completedCount={snapshot.completedCount}
		{isConnected}
	/>

	<TicketTracker
		{trackedNumber}
		summary={trackedSummary}
		{soundEnabled}
		onTrack={handleTrack}
		onClear={handleClearTrack}
		onToggleSound={handleToggleSound}
	/>

	<WaitingList waiting={snapshot.waiting} {trackedNumber} />
</div>
