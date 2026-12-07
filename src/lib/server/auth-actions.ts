import type { BetterAuth } from '#lib/auth.js';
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
