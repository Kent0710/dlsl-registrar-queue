import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { adminLoginSchema } from '$lib/validation/queue';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
	oauth_failed: 'Unable to complete Google sign-in. Please try again.',
	oauth_cancelled: 'Google sign-in was cancelled.',
	missing_code: 'Invalid authentication callback. Please try signing in again.'
};

function sanitizeNextPath(rawNext: string | null): string {
	if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//') || rawNext.startsWith('/admin')) {
		return '/';
	}
	return rawNext;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const nextPath = sanitizeNextPath(url.searchParams.get('next'));
	const { user } = await locals.safeGetSession();
	if (user) {
		throw redirect(303, nextPath);
	}

	const errorCode = url.searchParams.get('error');
	return {
		nextPath,
		authError: errorCode ? (AUTH_ERROR_MESSAGES[errorCode] ?? 'Authentication failed.') : null
	};
};

export const actions: Actions = {
	passwordLogin: async ({ request, locals, url }) => {
		const nextPath = sanitizeNextPath(url.searchParams.get('next'));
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
					form: 'Invalid email or password.'
				}
			});
		}

		throw redirect(303, nextPath);
	}
};
