import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type {
	AdminDirectoryEntry,
	AdminInviteRow,
	AdminQueueTicket,
	RegistrarStatusRow,
	RegistrarWindowRow
} from '$lib/database.types';
import { getManilaDateKey } from '$lib/utils/queue';
import {
	callWindowSchema,
	cancelInviteSchema,
	enqueueStudentSchema,
	inviteAdminSchema,
	revokeAdminSchema,
	serveTicketAtWindowSchema,
	systemStatusSchema,
	ticketIdSchema,
	toggleWindowSchema
} from '$lib/validation/queue';

async function requireAdmin(locals: App.Locals) {
	const { user, isAdmin, adminRole } = await locals.safeGetSession();
	if (!user || !isAdmin) {
		throw redirect(303, '/admin/login');
	}
	return { user, adminRole };
}

async function requireSupervisor(locals: App.Locals) {
	const { user, adminRole } = await requireAdmin(locals);
	if (adminRole !== 'supervisor') {
		throw redirect(303, '/admin');
	}
	return user;
}

export const load: PageServerLoad = async ({ locals }) => {
	const { user, adminRole } = await requireAdmin(locals);
	const today = getManilaDateKey();

	const [
		{ data: tickets, error: ticketsError },
		{ data: students, error: studentsError },
		{ data: windows },
		{ data: statusRow },
		directoryResult,
		invitesResult
	] = await Promise.all([
		locals.supabase
			.from('queue_tickets')
			.select(
				'id, service_date, queue_number, ticket_code, status, serving_window, call_count, last_called_at, created_at, updated_at, completed_at'
			)
			.eq('service_date', today)
			.order('queue_number', { ascending: true }),
		locals.supabase.from('queue_ticket_students').select('ticket_id, student_name'),
		locals.supabase
			.from('registrar_windows')
			.select('window_number, label, is_open, created_at, updated_at')
			.order('window_number', { ascending: true }),
		locals.supabase
			.from('registrar_status')
			.select('id, mode, notice_message, updated_by, updated_at')
			.eq('id', 1)
			.maybeSingle(),
		adminRole === 'supervisor'
			? locals.supabase.rpc('list_admin_directory')
			: Promise.resolve({ data: [] as AdminDirectoryEntry[] }),
		adminRole === 'supervisor'
			? locals.supabase
					.from('admin_invites')
					.select('email, display_name, role, invited_by, created_at')
					.order('created_at', { ascending: true })
			: Promise.resolve({ data: [] as AdminInviteRow[] })
	]);

	const nameByTicketId = new Map<string, string>();
	for (const row of students ?? []) {
		nameByTicketId.set(row.ticket_id, row.student_name);
	}

	const adminTickets: AdminQueueTicket[] = (tickets ?? []).map((ticket) => ({
		...ticket,
		student_name: nameByTicketId.get(ticket.id) ?? 'Unnamed Student'
	}));

	const systemStatus: RegistrarStatusRow = statusRow ?? {
		id: 1,
		mode: 'open',
		notice_message: '',
		updated_by: null,
		updated_at: new Date().toISOString()
	};

	return {
		today,
		adminUserId: user.id,
		adminEmail: user.email ?? '',
		adminRole,
		tickets: adminTickets,
		windows: (windows ?? []) as RegistrarWindowRow[],
		systemStatus,
		adminDirectory: (directoryResult.data ?? []) as AdminDirectoryEntry[],
		adminInvites: (invitesResult.data ?? []) as AdminInviteRow[],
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
				ticketCode: String(created.queue_number),
				studentName: created.student_name
			}
		};
	},

	callNext: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = callWindowSchema.safeParse({
			windowNumber: formData.get('windowNumber') ?? 1
		});

		if (!parsed.success) {
			return fail(400, {
				actionError: parsed.error.issues[0]?.message ?? 'Select a valid window (1 to 4).'
			});
		}

		const { error } = await locals.supabase.rpc('call_next_ticket', {
			p_window: parsed.data.windowNumber,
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
		const parsed = serveTicketAtWindowSchema.safeParse({
			ticketId: formData.get('ticketId'),
			windowNumber: formData.get('windowNumber') ?? 1
		});

		if (!parsed.success) {
			return fail(400, {
				actionError: parsed.error.issues[0]?.message ?? 'Invalid ticket or window.'
			});
		}

		const { error } = await locals.supabase.rpc('update_ticket_status', {
			p_ticket_id: parsed.data.ticketId,
			p_status: 'serving',
			p_window: parsed.data.windowNumber
		});

		if (error) {
			const status = error.code === 'P0001' ? 409 : 500;
			return fail(status, { actionError: error.message });
		}
		return { success: true };
	},

	toggleWindow: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = toggleWindowSchema.safeParse({
			windowNumber: formData.get('windowNumber'),
			isOpen: formData.get('isOpen')
		});

		if (!parsed.success) {
			return fail(400, { actionError: 'Invalid window configuration.' });
		}

		const { error } = await locals.supabase.rpc('set_window_open', {
			p_window: parsed.data.windowNumber,
			p_is_open: parsed.data.isOpen
		});

		if (error) {
			return fail(error.code === 'P0001' ? 409 : 500, { actionError: error.message });
		}
		return { success: true };
	},

	addWindow: async ({ locals }) => {
		await requireAdmin(locals);
		const { error } = await locals.supabase.rpc('add_registrar_window');

		if (error) {
			return fail(400, { actionError: error.message });
		}
		return { success: true };
	},

	setSystemStatus: async ({ request, locals }) => {
		await requireAdmin(locals);
		const formData = await request.formData();
		const parsed = systemStatusSchema.safeParse({
			mode: formData.get('mode'),
			noticeMessage: formData.get('noticeMessage') ?? ''
		});

		if (!parsed.success) {
			return fail(400, {
				actionError: parsed.error.issues[0]?.message ?? 'Invalid system status.'
			});
		}

		const { error } = await locals.supabase.rpc('set_registrar_status', {
			p_mode: parsed.data.mode,
			p_notice: parsed.data.noticeMessage
		});

		if (error) {
			return fail(500, { actionError: error.message });
		}
		return { success: true };
	},

	signOut: async ({ locals }) => {
		await locals.supabase.auth.signOut();
		throw redirect(303, '/admin/login');
	},

	inviteAdmin: async ({ request, locals }) => {
		await requireSupervisor(locals);
		const formData = await request.formData();
		const parsed = inviteAdminSchema.safeParse({
			email: formData.get('email'),
			displayName: formData.get('displayName'),
			role: formData.get('role') ?? 'registrar'
		});

		if (!parsed.success) {
			return fail(400, {
				staffError: parsed.error.issues[0]?.message ?? 'Invalid staff details.'
			});
		}

		const { error } = await locals.supabase.rpc('invite_registrar_admin', {
			p_email: parsed.data.email,
			p_display_name: parsed.data.displayName,
			p_role: parsed.data.role
		});

		if (error) {
			return fail(400, { staffError: error.message });
		}
		return { success: true };
	},

	revokeAdmin: async ({ request, locals }) => {
		await requireSupervisor(locals);
		const formData = await request.formData();
		const parsed = revokeAdminSchema.safeParse({
			userId: formData.get('userId')
		});

		if (!parsed.success) {
			return fail(400, { actionError: 'Invalid user identifier.' });
		}

		const { error } = await locals.supabase.rpc('revoke_registrar_admin', {
			p_user_id: parsed.data.userId
		});

		if (error) {
			return fail(400, { actionError: error.message });
		}
		return { success: true };
	},

	cancelInvite: async ({ request, locals }) => {
		await requireSupervisor(locals);
		const formData = await request.formData();
		const parsed = cancelInviteSchema.safeParse({
			email: formData.get('email')
		});

		if (!parsed.success) {
			return fail(400, { actionError: 'Invalid email address.' });
		}

		const { error } = await locals.supabase.rpc('cancel_admin_invite', {
			p_email: parsed.data.email
		});

		if (error) {
			return fail(400, { actionError: error.message });
		}
		return { success: true };
	}
};
