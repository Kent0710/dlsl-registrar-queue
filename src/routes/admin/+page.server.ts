import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { AdminQueueTicket } from '$lib/database.types';
import { getManilaDateKey } from '$lib/utils/queue';
import { enqueueStudentSchema, ticketIdSchema } from '$lib/validation/queue';

async function requireAdmin(locals: App.Locals) {
	const { user, isAdmin } = await locals.safeGetSession();
	if (!user || !isAdmin) {
		throw redirect(303, '/admin/login');
	}
	return user;
}

export const load: PageServerLoad = async ({ locals }) => {
	const user = await requireAdmin(locals);
	const today = getManilaDateKey();

	const { data: tickets, error: ticketsError } = await locals.supabase
		.from('queue_tickets')
		.select(
			'id, service_date, queue_number, ticket_code, status, call_count, last_called_at, created_at, updated_at, completed_at'
		)
		.eq('service_date', today)
		.order('queue_number', { ascending: true });

	const { data: students, error: studentsError } = await locals.supabase
		.from('queue_ticket_students')
		.select('ticket_id, student_name');

	const nameByTicketId = new Map<string, string>();
	for (const row of students ?? []) {
		nameByTicketId.set(row.ticket_id, row.student_name);
	}

	const adminTickets: AdminQueueTicket[] = (tickets ?? []).map((ticket) => ({
		...ticket,
		student_name: nameByTicketId.get(ticket.id) ?? 'Unnamed Student'
	}));

	return {
		today,
		adminEmail: user.email ?? '',
		tickets: adminTickets,
		loadError:
			ticketsError || studentsError
				? 'Unable to load queue records. Verify your database migration and RLS policies.'
				: null
	};
};

export const actions: Actions = {
	enqueue: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = enqueueStudentSchema.safeParse({
			studentName: formData.get('studentName')
		});

		if (!parsed.success) {
			return fail(400, {
				enqueueError: parsed.error.issues[0]?.message ?? 'Invalid student name.'
			});
		}

		const { data, error } = await locals.supabase.rpc('enqueue_student', {
			p_student_name: parsed.data.studentName
		});

		if (error || !data || data.length === 0) {
			return fail(500, {
				enqueueError: error?.message ?? 'Unable to issue queue number. Please try again.'
			});
		}

		const created = data[0];
		return {
			issued: {
				ticketCode: created.ticket_code,
				studentName: created.student_name
			}
		};
	},

	callNext: async ({ locals }) => {
		await requireAdmin(locals);
		const { error } = await locals.supabase.rpc('call_next_ticket', {
			p_complete_current: true
		});

		if (error) {
			return fail(500, { actionError: error.message });
		}
		return { success: true };
	},

	recall: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = ticketIdSchema.safeParse({ ticketId: formData.get('ticketId') });

		if (!parsed.success) {
			return fail(400, { actionError: 'Invalid ticket identifier.' });
		}

		const { error } = await locals.supabase.rpc('recall_ticket', {
			p_ticket_id: parsed.data.ticketId
		});

		if (error) {
			return fail(500, { actionError: error.message });
		}
		return { success: true };
	},

	complete: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = ticketIdSchema.safeParse({ ticketId: formData.get('ticketId') });

		if (!parsed.success) {
			return fail(400, { actionError: 'Invalid ticket identifier.' });
		}

		const { error } = await locals.supabase.rpc('update_ticket_status', {
			p_ticket_id: parsed.data.ticketId,
			p_status: 'completed'
		});

		if (error) {
			return fail(500, { actionError: error.message });
		}
		return { success: true };
	},

	noShow: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = ticketIdSchema.safeParse({ ticketId: formData.get('ticketId') });

		if (!parsed.success) {
			return fail(400, { actionError: 'Invalid ticket identifier.' });
		}

		const { error } = await locals.supabase.rpc('update_ticket_status', {
			p_ticket_id: parsed.data.ticketId,
			p_status: 'no_show'
		});

		if (error) {
			return fail(500, { actionError: error.message });
		}
		return { success: true };
	},

	cancel: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = ticketIdSchema.safeParse({ ticketId: formData.get('ticketId') });

		if (!parsed.success) {
			return fail(400, { actionError: 'Invalid ticket identifier.' });
		}

		const { error } = await locals.supabase.rpc('update_ticket_status', {
			p_ticket_id: parsed.data.ticketId,
			p_status: 'cancelled'
		});

		if (error) {
			return fail(500, { actionError: error.message });
		}
		return { success: true };
	},

	serveSpecific: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = ticketIdSchema.safeParse({ ticketId: formData.get('ticketId') });

		if (!parsed.success) {
			return fail(400, { actionError: 'Invalid ticket identifier.' });
		}

		const { error } = await locals.supabase.rpc('update_ticket_status', {
			p_ticket_id: parsed.data.ticketId,
			p_status: 'serving'
		});

		if (error) {
			return fail(500, { actionError: error.message });
		}
		return { success: true };
	},

	signOut: async ({ locals }) => {
		await locals.supabase.auth.signOut();
		throw redirect(303, '/admin/login');
	}
};
