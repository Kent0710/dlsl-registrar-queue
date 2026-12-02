<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fly, slide } from 'svelte/transition';
	import AdminQueueList from '$lib/components/admin/AdminQueueList.svelte';
	import InfoDeskForm from '$lib/components/admin/InfoDeskForm.svelte';
	import IssuedTicketModal from '$lib/components/admin/IssuedTicketModal.svelte';
	import StaffAccessPanel from '$lib/components/admin/StaffAccessPanel.svelte';
	import SystemStatusPanel from '$lib/components/admin/SystemStatusPanel.svelte';
	import WorkspaceShell from '$lib/components/ui/WorkspaceShell.svelte';
	import type {
		AdminQueueTicket,
		RegistrarStatusRow,
		RegistrarSystemMode,
		RegistrarWindowRow,
		TicketStatus
	} from '$lib/database.types';
	import { showToast } from '$lib/stores/toast.svelte';
	import { getSupabaseBrowserClient } from '$lib/supabase';
	import { getQueueSnapshot } from '$lib/utils/queue';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();

	let tickets = $state<AdminQueueTicket[]>([]);
	let windows = $state<RegistrarWindowRow[]>([]);
	let systemStatus = $state<RegistrarStatusRow>({
		id: 1,
		mode: 'open',
		notice_message: '',
		updated_by: null,
		updated_at: ''
	});

	$effect(() => {
		tickets = data.tickets;
	});

	$effect(() => {
		windows = data.windows;
	});

	$effect(() => {
		systemStatus = data.systemStatus;
	});

	let activeTab = $state<number>(0);
	let activeWindow = $state<number>(1);
	let windowsExpanded = $state<boolean>(true);
	let prefersReducedMotion = $state(false);
	let activeModal = $state<{ ticketCode: string; studentName: string } | null>(null);

	const snapshot = $derived(getQueueSnapshot(tickets));

	const tabs = $derived([
		{ id: 'desk', label: 'Information Desk' },
		{
			id: 'queue',
			label: 'Queue Management',
			mobileLabel: 'Queue'
		},
		{
			id: 'status',
			label: 'System Status',
			mobileLabel: 'Status'
		},
		...(data.adminRole === 'supervisor'
			? [
					{
						id: 'staff',
						label: 'Staff Access',
						mobileLabel: 'Staff'
					}
				]
			: [])
	]);

	function goToTab(target: number) {
		if (target < 0 || target >= tabs.length) return;
		if (target === 1 && activeTab === 1) {
			windowsExpanded = !windowsExpanded;
			return;
		}
		activeTab = target;
		if (target === 1) {
			windowsExpanded = true;
		}
	}

	function handleSelectWindow(win: number) {
		activeTab = 1;
		activeWindow = win;
		try {
			localStorage.setItem('dlsl-admin-window', String(win));
		} catch {
			// Ignore storage restrictions
		}
	}

	function handleIssued(payload: { ticketCode: string; studentName: string }) {
		activeModal = payload;
	}

	function createRollback() {
		const prevTickets = [...tickets];
		const prevWindows = [...windows];
		const prevStatus = { ...systemStatus };
		return (errorMessage?: string) => {
			tickets = prevTickets;
			windows = prevWindows;
			systemStatus = prevStatus;
			if (errorMessage) {
				showToast({
					title: 'Action could not be completed',
					description: errorMessage,
					tone: 'warning',
					durationMs: 4500
				});
			}
		};
	}

	function optimisticSetSystemStatus(mode: RegistrarSystemMode, noticeMessage: string) {
		const rollback = createRollback();
		systemStatus = {
			...systemStatus,
			mode,
			notice_message: noticeMessage,
			updated_at: new Date().toISOString()
		};
		return rollback;
	}

	function optimisticToggleWindow(windowNumber: number, nextOpen: boolean) {
		const rollback = createRollback();
		windows = windows.map((w) =>
			w.window_number === windowNumber ? { ...w, is_open: nextOpen } : w
		);
		return rollback;
	}

	function optimisticAddWindow() {
		const rollback = createRollback();
		const nextNum = windows.reduce((max, w) => Math.max(max, w.window_number), 0) + 1;
		if (nextNum <= 12) {
			const now = new Date().toISOString();
			windows = [
				...windows,
				{
					window_number: nextNum,
					label: `Window ${nextNum}`,
					is_open: true,
					created_at: now,
					updated_at: now
				}
			];
		}
		return rollback;
	}

	function optimisticCallNext(windowNumber: number) {
		const rollback = createRollback();
		const now = new Date().toISOString();
		const nextWaiting = [...tickets]
			.filter((t) => t.status === 'waiting')
			.sort((a, b) => a.queue_number - b.queue_number)[0];

		tickets = tickets.map((t) => {
			if (t.status === 'serving' && (t.serving_window === windowNumber || t.serving_window === null)) {
				return { ...t, status: 'completed' as TicketStatus, completed_at: now };
			}
			if (nextWaiting && t.id === nextWaiting.id) {
				return {
					...t,
					status: 'serving' as TicketStatus,
					serving_window: windowNumber,
					call_count: t.call_count + 1,
					last_called_at: now
				};
			}
			return t;
		});
		return rollback;
	}

	function optimisticRecall(ticketId: string) {
		const rollback = createRollback();
		const now = new Date().toISOString();
		const target = tickets.find((t) => t.id === ticketId);
		tickets = tickets.map((t) =>
			t.id === ticketId
				? { ...t, call_count: t.call_count + 1, last_called_at: now }
				: t
		);
		if (target) {
			showToast({
				title: `Re-alerted number ${target.ticket_code}`,
				description: `Sent another call alert for ${target.student_name}.`,
				tone: 'success',
				durationMs: 2800
			});
		}
		return rollback;
	}

	function optimisticSetStatus(ticketId: string, status: TicketStatus, windowNumber?: number) {
		const baseRollback = createRollback();
		const prevWindow = activeWindow;
		const now = new Date().toISOString();
		tickets = tickets.map((t) => {
			if (
				status === 'serving' &&
				windowNumber !== undefined &&
				t.status === 'serving' &&
				t.serving_window === windowNumber &&
				t.id !== ticketId
			) {
				return { ...t, status: 'completed' as TicketStatus, completed_at: now };
			}
			if (t.id === ticketId) {
				return {
					...t,
					status,
					serving_window: status === 'serving' ? (windowNumber ?? t.serving_window) : t.serving_window,
					call_count: status === 'serving' ? t.call_count + 1 : t.call_count,
					last_called_at: status === 'serving' ? now : t.last_called_at,
					completed_at:
						status === 'completed' || status === 'no_show' || status === 'cancelled'
							? now
							: null
				};
			}
			return t;
		});

		const switchedWindow = status === 'serving' && windowNumber !== undefined && windowNumber !== activeWindow;
		if (switchedWindow) {
			handleSelectWindow(windowNumber);
		}

		return (errorMessage?: string) => {
			baseRollback(errorMessage);
			if (switchedWindow) {
				handleSelectWindow(prevWindow);
			}
		};
	}

	onMount(() => {
		try {
			const savedWin = Number.parseInt(localStorage.getItem('dlsl-admin-window') ?? '', 10);
			if (savedWin >= 1 && savedWin <= 12) {
				activeWindow = savedWin;
			}
		} catch {
			// Ignore storage restrictions
		}

		const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = motionQuery.matches;
		const handleMotionChange = (event: MediaQueryListEvent) => {
			prefersReducedMotion = event.matches;
		};
		motionQuery.addEventListener('change', handleMotionChange);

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
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'registrar_windows'
				},
				() => {
					void invalidateAll();
				}
			)
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'registrar_status'
				},
				() => {
					void invalidateAll();
				}
			)
			.subscribe();

		return () => {
			motionQuery.removeEventListener('change', handleMotionChange);
			void supabase.removeChannel(channel);
		};
	});
</script>

<svelte:head>
	<title>Admin Console &middot; DLSL Registrar Queue</title>
</svelte:head>

<WorkspaceShell
	items={tabs}
	activeIndex={activeTab}
	ariaLabel="Registrar admin sections"
	onSelect={goToTab}
	sidebarExtraAfterIndex={1}
>
	{#snippet sidebarExtra()}
		{#if activeTab === 1 && windowsExpanded}
			<div
				transition:slide={{ duration: prefersReducedMotion ? 0 : 200, easing: cubicOut }}
				class="ml-3 flex flex-col gap-0.5 border-l border-line py-1 pl-3"
			>
				{#each windows as win (win.window_number)}
					{@const isSelected = activeWindow === win.window_number}
					{@const winTicket = snapshot.servingByWindow[win.window_number] ?? null}
					<button
						type="button"
						onclick={() => handleSelectWindow(win.window_number)}
						class="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors duration-150 {isSelected
							? 'bg-primary-subtle font-semibold text-primary'
							: win.is_open
								? 'font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink'
								: 'font-medium text-ink-muted opacity-65 hover:opacity-100'}"
					>
						<span>{win.label}</span>
						<span class="tabular-nums">
							{#if !win.is_open}
								Offline
							{:else if winTicket}
								{winTicket.queue_number}
							{:else}
								Open
							{/if}
						</span>
					</button>
				{/each}

				{#if windows.length < 12}
					<form
						method="POST"
						action="?/addWindow"
						use:enhance={() => {
							const rollback = optimisticAddWindow();
							return async ({ result, update }) => {
								if (result.type === 'failure') {
									const errMsg =
										typeof result.data?.actionError === 'string'
											? result.data.actionError
											: 'Unable to add window.';
									rollback(errMsg);
									await update({ reset: false });
									return;
								}
								if (result.type === 'error') {
									rollback('Unable to reach the server.');
									return;
								}
								await update({ reset: false });
							};
						}}
						class="mt-1"
					>
						<button
							type="submit"
							class="flex min-h-8 w-full cursor-pointer items-center rounded-lg px-2.5 text-left text-xs font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
						>
							+ Add Window
						</button>
					</form>
				{/if}
			</div>
		{/if}
	{/snippet}

	{#if data.loadError}
		<div class="rounded-xl border border-danger bg-danger-subtle p-4 text-sm text-danger" role="alert">
			{data.loadError}
		</div>
	{/if}

	{#if activeTab === 0}
		<div in:fly={{ y: prefersReducedMotion ? 0 : 8, duration: prefersReducedMotion ? 0 : 180, easing: cubicOut, opacity: 0 }}>
			<InfoDeskForm error={form?.enqueueError ?? null} onIssued={handleIssued} />
		</div>
	{:else if activeTab === 1}
		<div in:fly={{ y: prefersReducedMotion ? 0 : 8, duration: prefersReducedMotion ? 0 : 180, easing: cubicOut, opacity: 0 }}>
			<AdminQueueList
				{activeWindow}
				{windows}
				servingByWindow={snapshot.servingByWindow}
				waiting={snapshot.waiting}
				onSelectWindow={handleSelectWindow}
				onOptimisticToggleWindow={optimisticToggleWindow}
				onOptimisticAddWindow={optimisticAddWindow}
				onOptimisticCallNext={optimisticCallNext}
				onOptimisticRecall={optimisticRecall}
				onOptimisticSetStatus={optimisticSetStatus}
			/>
		</div>
	{:else if activeTab === 2}
		<div in:fly={{ y: prefersReducedMotion ? 0 : 8, duration: prefersReducedMotion ? 0 : 180, easing: cubicOut, opacity: 0 }}>
			<SystemStatusPanel
				{systemStatus}
				onOptimisticStatus={optimisticSetSystemStatus}
			/>
		</div>
	{:else if data.adminRole === 'supervisor'}
		<div in:fly={{ y: prefersReducedMotion ? 0 : 8, duration: prefersReducedMotion ? 0 : 180, easing: cubicOut, opacity: 0 }}>
			<StaffAccessPanel
				currentUserId={data.adminUserId}
				directory={data.adminDirectory}
				invites={data.adminInvites}
				formError={form?.staffError ?? null}
			/>
		</div>
	{/if}
</WorkspaceShell>

<IssuedTicketModal ticket={activeModal} onClose={() => (activeModal = null)} />
