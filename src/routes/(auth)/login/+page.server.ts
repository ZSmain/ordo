import { loginSchema } from '#lib/schema/auth.js';
import {
	flattenValidation,
	getAuthErrorMessage,
	getSafeRedirectTo,
	readFormString,
	signInSocial
} from '#lib/server/auth-actions.js';
import { fail, redirect } from '@sveltejs/kit';
import * as v from 'valibot';
import type { Actions } from './$types';

export const actions: Actions = {
	signInEmail: async (event) => {
		const formData = await event.request.formData();
		const values = {
			email: readFormString(formData, 'email'),
			password: readFormString(formData, 'password'),
			redirectTo: await getSafeRedirectTo(event.locals.auth, readFormString(formData, 'redirectTo'))
		};

		const result = v.safeParse(loginSchema, values);
		if (!result.success) {
			const { message, errors } = flattenValidation(result.issues);
			return fail(400, {
				action: 'signInEmail',
				message,
				errors,
				values: {
					email: values.email,
					redirectTo: values.redirectTo
				}
			});
		}

		try {
			await event.locals.auth.api.signInEmail({
				body: {
					email: result.output.email,
					password: result.output.password
				},
				headers: event.request.headers
			});
		} catch (error) {
			return fail(400, {
				action: 'signInEmail',
				message: getAuthErrorMessage(error, 'Login failed'),
				values: {
					email: result.output.email,
					redirectTo: values.redirectTo
				}
			});
		}

		throw redirect(303, values.redirectTo);
	},
	signInSocial: signInSocial
};
