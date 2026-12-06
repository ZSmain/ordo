declare global {
	namespace App {
		interface Locals {
			db: DrizzleClient;
			auth: BetterAuth;
			user?: {
				id: string;
				email: string;
				name: string;
				emailVerified: boolean;
				image?: string | null;
				createdAt: Date;
				updatedAt: Date;
			};
		}
	}
}

export {};
