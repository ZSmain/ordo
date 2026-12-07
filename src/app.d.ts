import type { BetterAuth } from '#lib/auth.js';
import type { User } from 'better-auth';

declare global {
	namespace App {
		interface Locals {
			db: DrizzleClient;
			auth: BetterAuth;
			user?: User;
		}
	}
}

export {};
