import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

function sanitizeNextPath(rawNext: string | null): string {
	if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
		return '/admin';
	}
	return rawNext;
}

export const GET: RequestHandler = async ({ url, locals }) => {
	const code = url.searchParams.get('code');
	const oauthError = url.searchParams.get('error');
	const nextPath = sanitizeNextPath(url.searchParams.get('next'));

	if (oauthError) {
		throw redirect(303, '/admin/login?error=oauth_cancelled');
	}

	if (!code) {
		throw redirect(303, '/admin/login?error=missing_code');
	}

	const { error: exchangeError } = await locals.supabase.auth.exchangeCodeForSession(code);

	if (exchangeError) {
		throw redirect(303, '/admin/login?error=oauth_failed');
	}

	const { user, isAdmin } = await locals.safeGetSession();

	if (!user || !isAdmin) {
		await locals.supabase.auth.signOut();
		throw redirect(303, '/admin/login?error=not_authorized');
	}

	throw redirect(303, nextPath);
};
