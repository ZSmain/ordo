import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { asset } from '$app/paths';
import { self as sw } from '$app/service-worker';

const STATIC_CACHE = `cache-${version}-static`;
const RUNTIME_CACHE = `cache-${version}-runtime`;

const ASSETS = [
	...immutable.map(({ path }) => new URL(path, sw.registration.scope).pathname),
	...assets.map(({ path }) => asset(path))
];
const ASSET_SET = new Set(ASSETS);

const AUTH_PATHS = new Set(['/login', '/signup']);
const MAX_RUNTIME_ENTRIES = 100;

sw.addEventListener('install', (event) => {
	event.waitUntil(precacheAssets().then(() => sw.skipWaiting()));
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(removeOldCaches().then(() => sw.clients.claim()));
});

sw.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url);

	if (shouldBypass(event.request, url)) return;

	if (ASSET_SET.has(url.pathname)) {
		event.respondWith(cacheFirst(event));
		return;
	}

	// Navigation HTML embeds user data, so it is never cached.
	if (event.request.mode === 'navigate') {
		event.respondWith(handleNavigation(event));
		return;
	}

	event.respondWith(staleWhileRevalidate(event));
});

async function precacheAssets() {
	const cache = await caches.open(STATIC_CACHE);
	const results = await Promise.allSettled(ASSETS.map((path) => cache.add(path)));
	const failed = results.filter((result) => result.status === 'rejected').length;

	if (failed > 0) {
		console.warn(`[sw] Failed to pre-cache ${failed}/${ASSETS.length} assets`);
	}
}

async function removeOldCaches() {
	for (const key of await caches.keys()) {
		if (key !== STATIC_CACHE && key !== RUNTIME_CACHE) {
			await caches.delete(key);
		}
	}

	if ('navigationPreload' in sw.registration) {
		try {
			await sw.registration.navigationPreload.enable();
		} catch {
			// Navigation preload is optional.
		}
	}
}

function shouldBypass(request: Request, url: URL): boolean {
	return (
		request.method !== 'GET' ||
		url.origin !== sw.location.origin ||
		request.headers.has('range') ||
		AUTH_PATHS.has(url.pathname) ||
		url.pathname.startsWith('/api/') ||
		url.pathname.includes('.remote') ||
		url.pathname.endsWith('__data.json') ||
		url.searchParams.has('__data') ||
		url.searchParams.has('x-sveltekit-invalidated')
	);
}

function isCacheableResponse(response: unknown): response is Response {
	return (
		response instanceof Response &&
		response.status === 200 &&
		response.type === 'basic' &&
		!response.headers.get('content-type')?.includes('text/html') &&
		!response.headers.get('cache-control')?.includes('no-store')
	);
}

async function cacheFirst(event: FetchEvent): Promise<Response> {
	const cache = await caches.open(STATIC_CACHE);
	const cached = await cache.match(event.request);
	if (cached) return cached;

	try {
		const response = await fetch(event.request);
		if (isCacheableResponse(response)) {
			event.waitUntil(cache.put(event.request, response.clone()));
		}
		return response;
	} catch {
		throw new Error('No cached response available');
	}
}

async function handleNavigation(event: FetchEvent): Promise<Response> {
	try {
		const preload = event.preloadResponse
			? await event.preloadResponse.catch(() => undefined)
			: undefined;
		return preload ?? (await fetch(event.request));
	} catch {
		const cache = await caches.open(STATIC_CACHE);
		const offline = await cache.match('/offline.html');
		if (offline) return offline;
		throw new Error('No cached response available');
	}
}

async function staleWhileRevalidate(event: FetchEvent): Promise<Response> {
	const cache = await caches.open(RUNTIME_CACHE);
	const cached = await cache.match(event.request);
	const network = revalidate(event, cache);

	if (cached) {
		event.waitUntil(network);
		return cached;
	}

	const response = await network;
	if (response) return response;

	throw new Error('No cached response available');
}

async function revalidate(event: FetchEvent, cache: Cache): Promise<Response | undefined> {
	try {
		const response = await fetch(event.request);

		if (isCacheableResponse(response)) {
			await cache.put(event.request, response.clone());
			await trimCache();
		}

		return response;
	} catch {
		return undefined;
	}
}

async function trimCache() {
	const cache = await caches.open(RUNTIME_CACHE);
	const keys = await cache.keys();
	if (keys.length <= MAX_RUNTIME_ENTRIES) return;

	for (let i = 0; i < keys.length - MAX_RUNTIME_ENTRIES; i++) {
		await cache.delete(keys[i]);
	}
}
