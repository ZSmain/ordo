import type { LayoutServerLoadEvent } from './$types';
import { redirect } from '@sveltejs/kit';

export const load = async ({ locals }: LayoutServerLoadEvent) => {
	if (!locals.user) {
		throw redirect(302, '/login');
	}

	return {
		user: locals.user
	};
};
