import type { PageServerLoad } from './$types';
import { getManilaDateKey } from '$lib/utils/queue';
import type { PublicQueueTicket } from '$lib/database.types';

export const load: PageServerLoad = async ({ locals }) => {
	const today = getManilaDateKey();

	const { data, error } = await locals.supabase
		.from('queue_tickets')
		.select(
			'id, service_date, queue_number, ticket_code, status, call_count, last_called_at, created_at, updated_at, completed_at'
		)
		.eq('service_date', today)
		.order('queue_number', { ascending: true });

	return {
		today,
		initialTickets: (data ?? []) as PublicQueueTicket[],
		loadError: error ? 'Unable to load the live queue right now.' : null
	};
};
