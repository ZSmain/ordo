import type { BetterAuth } from '#lib/auth.js';
import { googleSignInSchema } from '#lib/schema/auth.js';
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import * as v from 'valibot';

type ValidationIssues = Parameters<typeof v.flatten>[0];

export function flattenValidation(
	issues: ValidationIssues,
	fallbackMessage = 'Please correct the highlighted fields.'
) {
	const flattened = v.flatten(issues);

	return {
		message: flattened.root?.join(', ') || fallbackMessage,
		errors: (flattened.nested ?? {}) as Record<string, string[]>
	};
}

export async function getSafeRedirectTo(
	auth: BetterAuth,
	redirectTo: string | null | undefined,
	fallback = '/'
) {
	const context = await auth.$context;

	return redirectTo && context.isTrustedOrigin(redirectTo, { allowRelativePaths: true })
		? redirectTo
		: fallback;
}

export function readFormString(formData: FormData, key: string) {
	return formData.get(key)?.toString() ?? '';
}

export function getAuthErrorMessage(error: unknown, fallback: string) {
	return error instanceof Error && error.message ? error.message : fallback;
}

export async function signInSocial(event: RequestEvent) {
	const formData = await event.request.formData();
	const values = {
		provider: readFormString(formData, 'provider') || 'google',
		redirectTo: await getSafeRedirectTo(event.locals.auth, readFormString(formData, 'redirectTo'))
	};

	const result = v.safeParse(googleSignInSchema, {
		provider: values.provider,
		redirectTo: values.redirectTo
	});
	if (!result.success) {
		const { message } = flattenValidation(result.issues, 'Google sign-in failed');
		return fail(400, {
			action: 'signInSocial',
			message,
			values: {
				redirectTo: values.redirectTo
			}
		});
	}

	let redirectUrl: string | undefined;

	try {
		const socialResult = await event.locals.auth.api.signInSocial({
			body: {
				provider: result.output.provider,
				callbackURL: values.redirectTo
			},
			headers: event.request.headers
		});

		redirectUrl = socialResult.url;
	} catch (error) {
		return fail(400, {
			action: 'signInSocial',
			message: getAuthErrorMessage(error, 'Google sign-in failed'),
			values: {
				redirectTo: values.redirectTo
			}
		});
	}

	if (!redirectUrl) {
		return fail(400, {
			action: 'signInSocial',
			message: 'Google sign-in failed',
			values: {
				redirectTo: values.redirectTo
			}
		});
	}

	throw redirect(303, redirectUrl);
}

export function isMissingSessionError(error: unknown) {
	const errorBody =
		error && typeof error === 'object' && 'body' in error
			? ((error as { body?: { code?: string } }).body ?? null)
			: null;

	return (
		(error instanceof Error && error.message.includes('Failed to get session')) ||
		errorBody?.code === 'FAILED_TO_GET_SESSION'
	);
}
