import { defineConfig, bindings } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'ordo',
		compatibilityDate: '2025-09-27',
		compatibilityFlags: ['nodejs_als', 'nodejs_compat'],
		observability: {
			enabled: true
		},
		env: {
			DB: bindings.d1({ name: 'ordo-db', id: '4db33866-d7e1-40f8-9016-c97959da4e22' }),
			ORIGIN: bindings.secret(),
			BETTER_AUTH_SECRET: bindings.secret(),
			GOOGLE_CLIENT_ID: bindings.secret(),
			GOOGLE_CLIENT_SECRET: bindings.secret()
		}
	}
});
