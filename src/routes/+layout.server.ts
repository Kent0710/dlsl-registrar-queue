import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, depends }) => {
	depends('supabase:auth');
	const { session, user, isAdmin, adminRole } = await locals.safeGetSession();

	return {
		session,
		user,
		isAdmin,
		adminRole
	};
};
