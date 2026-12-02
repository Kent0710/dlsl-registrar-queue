import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getManilaDateKey } from '$lib/utils/queue';
import type { PublicQueueTicket, RegistrarStatusRow, RegistrarWindowRow } from '$lib/database.types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { user } = await locals.safeGetSession();
	if (!user) {
		const target = url.search ? `/${url.search}` : '/';
		const loginUrl = target === '/' ? '/login' : `/login?next=${encodeURIComponent(target)}`;
		throw redirect(303, loginUrl);
	}

	const today = getManilaDateKey();

	const [{ data: tickets, error: ticketsError }, { data: windows }, { data: statusRow }] =
		await Promise.all([
			locals.supabase
				.from('queue_tickets')
				.select(
					'id, service_date, queue_number, ticket_code, status, serving_window, call_count, last_called_at, created_at, updated_at, completed_at'
				)
				.eq('service_date', today)
				.order('queue_number', { ascending: true }),
			locals.supabase
				.from('registrar_windows')
				.select('window_number, label, is_open, created_at, updated_at')
				.order('window_number', { ascending: true }),
			locals.supabase
				.from('registrar_status')
				.select('id, mode, notice_message, updated_by, updated_at')
				.eq('id', 1)
				.maybeSingle()
		]);

	const systemStatus: RegistrarStatusRow = statusRow ?? {
		id: 1,
		mode: 'open',
		notice_message: '',
		updated_by: null,
		updated_at: new Date().toISOString()
	};

	return {
		today,
		initialTickets: (tickets ?? []) as PublicQueueTicket[],
		initialWindows: (windows ?? []) as RegistrarWindowRow[],
		initialStatus: systemStatus,
		loadError: ticketsError ? 'Unable to load the live queue right now.' : null
	};
};

export const actions: Actions = {
	signOut: async ({ locals }) => {
		await locals.supabase.auth.signOut();
		throw redirect(303, '/login');
	}
};
