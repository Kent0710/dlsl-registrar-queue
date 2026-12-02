import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { adminLoginSchema } from '$lib/validation/queue';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
	not_authorized:
		'This Google account is not registered as a DLSL Registrar admin. Contact your supervisor to add your account.',
	oauth_failed: 'Unable to complete Google sign-in. Please try again.',
	oauth_cancelled: 'Google sign-in was cancelled.',
	missing_code: 'Invalid authentication callback. Please try signing in again.'
};

export const load: PageServerLoad = async ({ locals, url }) => {
	const { user, isAdmin } = await locals.safeGetSession();
	if (user && isAdmin) {
		throw redirect(303, '/admin');
	}

	const errorCode = url.searchParams.get('error');
	return {
		authError: errorCode ? (AUTH_ERROR_MESSAGES[errorCode] ?? 'Authentication failed.') : null
	};
};

export const actions: Actions = {
	passwordLogin: async ({ request, locals }) => {
		const formData = await request.formData();
		const parsed = adminLoginSchema.safeParse({
			email: formData.get('email'),
			password: formData.get('password')
		});

		if (!parsed.success) {
			const fieldErrors = parsed.error.flatten().fieldErrors;
			return fail(400, {
				email: String(formData.get('email') ?? ''),
				errors: {
					email: fieldErrors.email?.[0] ?? null,
					password: fieldErrors.password?.[0] ?? null,
					form: null
				}
			});
		}

		const { error: signInError } = await locals.supabase.auth.signInWithPassword({
			email: parsed.data.email,
			password: parsed.data.password
		});

		if (signInError) {
			return fail(401, {
				email: parsed.data.email,
				errors: {
					email: null,
					password: null,
					form: 'Invalid registrar email or password.'
				}
			});
		}

		await locals.supabase.rpc('claim_admin_access');

		const { isAdmin } = await locals.safeGetSession();
		if (!isAdmin) {
			await locals.supabase.auth.signOut();
			return fail(403, {
				email: parsed.data.email,
				errors: {
					email: null,
					password: null,
					form: AUTH_ERROR_MESSAGES.not_authorized
				}
			});
		}

		throw redirect(303, '/admin');
	}
};
