import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

function sanitizeNextPath(rawNext: string | null): string {
	if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
		return '/';
	}
	return rawNext;
}

export const GET: RequestHandler = async ({ url, locals }) => {
	const code = url.searchParams.get('code');
	const oauthError = url.searchParams.get('error');
	const nextPath = sanitizeNextPath(url.searchParams.get('next'));
	const isAdminTarget = nextPath.startsWith('/admin');
	const errorRoute = isAdminTarget ? '/admin/login' : '/login';

	if (oauthError) {
		throw redirect(303, `${errorRoute}?error=oauth_cancelled`);
	}

	if (!code) {
		throw redirect(303, `${errorRoute}?error=missing_code`);
	}

	const { error: exchangeError } = await locals.supabase.auth.exchangeCodeForSession(code);

	if (exchangeError) {
		throw redirect(303, `${errorRoute}?error=oauth_failed`);
	}

	await locals.supabase.rpc('claim_admin_access');

	const { user, isAdmin } = await locals.safeGetSession();

	if (!user) {
		throw redirect(303, `${errorRoute}?error=oauth_failed`);
	}

	if (isAdminTarget && !isAdmin) {
		await locals.supabase.auth.signOut();
		throw redirect(303, '/admin/login?error=not_authorized');
	}

	throw redirect(303, nextPath);
};
