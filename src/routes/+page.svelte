<script lang="ts">
	import { onMount } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';
	import { page } from '$app/state';
	import LiveQueueStage from '$lib/components/queue/LiveQueueStage.svelte';
	import TicketTracker from '$lib/components/queue/TicketTracker.svelte';
	import WorkspaceShell from '$lib/components/ui/WorkspaceShell.svelte';
	import type {
		PublicQueueTicket,
		RegistrarStatusRow,
		RegistrarWindowRow
	} from '$lib/database.types';
	import { showToast } from '$lib/stores/toast.svelte';
	import { getSupabaseBrowserClient } from '$lib/supabase';
	import { triggerStudentCallAlert, unlockAudioAlert } from '$lib/utils/alerts';
	import { getQueueSnapshot, getTrackedTicketSummary } from '$lib/utils/queue';
	import { formatTicketCode, ticketLookupSchema } from '$lib/validation/queue';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	const isAdminView = $derived(Boolean(data.isAdmin));
	const STEPS = $derived(
		isAdminView
			? ([{ id: 'queue', label: 'Live Queue' }] as const)
			: ([
					{ id: 'track', label: 'Track Number' },
					{ id: 'queue', label: 'Live Queue' }
				] as const)
	);

	let tickets = $state<PublicQueueTicket[]>([]);
	let windows = $state<RegistrarWindowRow[]>([]);
	let systemStatus = $state<RegistrarStatusRow>({
		id: 1,
		mode: 'open',
		notice_message: '',
		updated_by: null,
		updated_at: ''
	});
	let isConnected = $state(false);
	let trackedNumber = $state<number | null>(null);
	let soundEnabled = $state(true);
	let lastAlertSignature = $state<string | null>(null);

	let activeStep = $state<number>(0);
	let prefersReducedMotion = $state(false);

	$effect(() => {
		tickets = data.initialTickets;
	});

	$effect(() => {
		windows = data.initialWindows;
	});

	$effect(() => {
		systemStatus = data.initialStatus;
	});

	const storageKey = $derived(`dlsl-tracked-ticket:${data.today}`);
	const snapshot = $derived(getQueueSnapshot(tickets));
	const openWindows = $derived(
		windows.filter((w) => w.is_open).sort((a, b) => a.window_number - b.window_number)
	);
	const trackedSummary = $derived(getTrackedTicketSummary(tickets, trackedNumber));

	function goToStep(target: number) {
		if (target < 0 || target >= STEPS.length || target === activeStep) return;
		activeStep = target;
	}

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
		const code = formatTicketCode(queueNumber);
		const existsInQueue = tickets.some((t) => t.queue_number === queueNumber);

		if (!existsInQueue) {
			showToast({
				title: `Number ${code} isn't in line yet`,
				description:
					'Please wait a moment for the Information Desk to log your number, or double-check the number given to you.',
				tone: 'neutral',
				durationMs: 5000
			});
			return;
		}

		persistTrackedNumber(queueNumber);
		showToast({
			title: `Tracking number ${code}`,
			description: 'You will be alerted here as soon as your turn is called.',
			tone: 'success',
			durationMs: 3200
		});
		goToStep(1);
	}

	function handleClearTrack() {
		lastAlertSignature = null;
		persistTrackedNumber(null);
		goToStep(0);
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

	function upsertWindow(incoming: RegistrarWindowRow) {
		const idx = windows.findIndex((w) => w.window_number === incoming.window_number);
		if (idx >= 0) {
			const next = [...windows];
			next[idx] = incoming;
			windows = next;
		} else {
			windows = [...windows, incoming].sort((a, b) => a.window_number - b.window_number);
		}
	}

	async function resyncQueue() {
		const supabase = getSupabaseBrowserClient();
		const [{ data: freshTickets }, { data: freshWindows }, { data: freshStatus }] =
			await Promise.all([
				supabase
					.from('queue_tickets')
					.select(
						'id, service_date, queue_number, ticket_code, status, serving_window, call_count, last_called_at, created_at, updated_at, completed_at'
					)
					.eq('service_date', data.today)
					.order('queue_number', { ascending: true }),
				supabase
					.from('registrar_windows')
					.select('window_number, label, is_open, created_at, updated_at')
					.order('window_number', { ascending: true }),
				supabase
					.from('registrar_status')
					.select('id, mode, notice_message, updated_by, updated_at')
					.eq('id', 1)
					.maybeSingle()
			]);

		if (freshTickets) {
			tickets = freshTickets as PublicQueueTicket[];
		}
		if (freshWindows) {
			windows = freshWindows as RegistrarWindowRow[];
		}
		if (freshStatus) {
			systemStatus = freshStatus as RegistrarStatusRow;
		}
	}

	$effect(() => {
		if (isAdminView || !trackedSummary || !trackedSummary.isServing) return;
		const signature = `${trackedSummary.ticket.id}:${trackedSummary.ticket.call_count}:${trackedSummary.ticket.last_called_at ?? ''}`;
		if (lastAlertSignature !== signature) {
			lastAlertSignature = signature;
			triggerStudentCallAlert(soundEnabled);
			if (activeStep !== 1) {
				goToStep(1);
			}
		}
	});

	onMount(() => {
		const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = motionQuery.matches;
		const handleMotionChange = (event: MediaQueryListEvent) => {
			prefersReducedMotion = event.matches;
		};
		motionQuery.addEventListener('change', handleMotionChange);

		if (!isAdminView) {
			const urlParam = page.url.searchParams.get('ticket');
			if (urlParam) {
				const parsed = ticketLookupSchema.safeParse(urlParam);
				if (parsed.success) {
					persistTrackedNumber(parsed.data);
					activeStep = 1;
				}
			} else {
				try {
					const saved = localStorage.getItem(storageKey);
					if (saved) {
						const parsed = ticketLookupSchema.safeParse(saved);
						if (parsed.success) {
							trackedNumber = parsed.data;
							activeStep = 1;
						}
					}
				} catch {
					// Ignore storage access errors
				}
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
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'registrar_windows'
				},
				(payload) => {
					if (payload.eventType === 'DELETE') {
						const oldWin = payload.old as { window_number?: number };
						if (oldWin.window_number !== undefined) {
							windows = windows.filter((w) => w.window_number !== oldWin.window_number);
						}
						return;
					}
					const nextWin = payload.new as RegistrarWindowRow;
					if (nextWin?.window_number) {
						upsertWindow(nextWin);
					}
				}
			)
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'registrar_status'
				},
				(payload) => {
					const nextStatus = payload.new as RegistrarStatusRow;
					if (nextStatus?.mode) {
						systemStatus = nextStatus;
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
			motionQuery.removeEventListener('change', handleMotionChange);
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

{#if systemStatus.mode !== 'open'}
	<div class="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center py-12 text-center">
		<section class="w-full rounded-2xl border border-line bg-surface p-8">
			<p class="text-sm font-medium text-primary">
				De La Salle Lipa Registrar Office
			</p>
			<h1 class="mt-2 text-2xl font-semibold tracking-tight text-ink">
				{systemStatus.mode === 'lunch_break'
					? 'Registrar Is on Lunch Break'
					: 'Registrar Office Is Currently Closed'}
			</h1>
			<p class="mt-3 text-sm leading-relaxed text-ink-secondary">
				{#if systemStatus.notice_message}
					{systemStatus.notice_message}
				{:else if systemStatus.mode === 'lunch_break'}
					Queueing is temporarily paused for lunch break. Service will resume shortly.
				{:else}
					The enrollment queue is closed for the day. Please return during regular registrar office
					hours.
				{/if}
			</p>
		</section>
	</div>
{:else}
	<WorkspaceShell items={STEPS} activeIndex={activeStep} ariaLabel="Queue views" onSelect={goToStep}>
		{#if data.loadError}
			<div
				class="rounded-xl border border-danger bg-danger-subtle p-4 text-sm text-danger"
				role="alert"
			>
				{data.loadError}
			</div>
		{/if}

		{#if !isAdminView && activeStep === 0}
			<div
				in:fly={{
					y: prefersReducedMotion ? 0 : 8,
					duration: prefersReducedMotion ? 0 : 180,
					easing: cubicOut,
					opacity: 0
				}}
				class="flex flex-1 flex-col"
			>
				<TicketTracker
					{trackedNumber}
					summary={trackedSummary}
					{soundEnabled}
					onTrack={handleTrack}
					onClear={handleClearTrack}
					onToggleSound={handleToggleSound}
					onViewLiveQueue={() => goToStep(1)}
				/>
			</div>
		{:else}
			<div
				in:fly={{
					y: prefersReducedMotion ? 0 : 8,
					duration: prefersReducedMotion ? 0 : 180,
					easing: cubicOut,
					opacity: 0
				}}
				class="flex flex-col gap-5"
			>
				{#if !isAdminView && trackedSummary?.isServing}
					<TicketTracker
						{trackedNumber}
						summary={trackedSummary}
						{soundEnabled}
						onTrack={handleTrack}
						onClear={handleClearTrack}
						onToggleSound={handleToggleSound}
					/>
				{/if}

				<LiveQueueStage
					{openWindows}
					servingByWindow={snapshot.servingByWindow}
					waiting={snapshot.waiting}
					trackedNumber={isAdminView ? null : trackedNumber}
					{isConnected}
				/>
			</div>
		{/if}
	</WorkspaceShell>
{/if}
