import {
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	SESSION_CACHE_SECONDS,
	SESSION_IDLE_SECONDS,
} from "@bluprint/shared";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { haveIBeenPwned } from "better-auth/plugins";
import { Database } from "../db/database.module";
import {
	SIGN_UP_PATH,
	UPDATE_USER_PATH,
	VERIFY_PASSWORD_PATH,
} from "./auth-paths";
import { withProblemDetails } from "./auth-problem-details";
import {
	changePasswordRateLimitRules,
	requireRevokeOtherSessions,
} from "./change-password/change-password-options";
import {
	PasswordResetDelivery,
	passwordResetOptions,
} from "./password-reset/password-reset-options";
import { rejectGuessablePassword } from "./password-policy/password-policy";

const MINUTE = 60;

export interface AuthOptions {
	secret: string;
	baseURL: string;
	trustedOrigins: string[];
	checkBreachedPasswords: boolean;
	rateLimitEnabled?: boolean;
	/** Set only when the proxy gate guarantees the header (ADR 0066); otherwise a client could forge its IP. */
	clientIpHeader?: string | undefined;
	passwordReset: PasswordResetDelivery;
}

export function createAuth(db: Database, options: AuthOptions) {
	const passwordReset = passwordResetOptions(options.passwordReset);
	const auth = betterAuth({
		// transaction defaults off, which would make user/account/session three separate autocommits
		database: drizzleAdapter(db, { provider: "pg", transaction: true }),
		secret: options.secret,
		baseURL: options.baseURL,
		trustedOrigins: options.trustedOrigins,
		// only the HTTP routes close: auth.api.signUpEmail (ADR 0011), auth.api.verifyPassword (for the account deletion, #585) and updateUser still work on the server
		disabledPaths: [SIGN_UP_PATH, VERIFY_PASSWORD_PATH, UPDATE_USER_PATH],
		advanced: {
			// pinned: Better Auth disables this itself when NODE_ENV is "test"
			disableOriginCheck: false,
			...(options.clientIpHeader && {
				ipAddress: { ipAddressHeaders: [options.clientIpHeader] },
			}),
		},
		emailAndPassword: {
			enabled: true,
			minPasswordLength: PASSWORD_MIN_LENGTH,
			maxPasswordLength: PASSWORD_MAX_LENGTH,
			...passwordReset.emailAndPassword,
		},
		verification: passwordReset.verification,
		// fails closed: while the HIBP API is unreachable, setting a password answers 500 (ADR 0052)
		plugins: [haveIBeenPwned({ enabled: options.checkBreachedPasswords })],
		session: {
			expiresIn: SESSION_IDLE_SECONDS,
			updateAge: SESSION_CACHE_SECONDS,
			cookieCache: {
				enabled: true,
				strategy: "jwt",
				maxAge: SESSION_CACHE_SECONDS,
			},
		},
		user: {
			additionalFields: {
				// input: false is what stops a sign-up payload from setting it (ADR 0013)
				isPlatformAdmin: {
					type: "boolean",
					required: true,
					defaultValue: false,
					input: false,
				},
			},
		},
		hooks: {
			before: createAuthMiddleware(async (ctx) => {
				requireRevokeOtherSessions(ctx);
				await rejectGuessablePassword(ctx);
			}),
		},
		// enabled explicitly: the default is off outside production
		rateLimit: {
			enabled: options.rateLimitEnabled ?? true,
			window: MINUTE,
			max: 100,
			// spelled out: the library's own default for this path is stricter and invisible (3/10s)
			customRules: {
				"/sign-in/email": { window: MINUTE, max: 5 },
				...changePasswordRateLimitRules,
				...passwordReset.rateLimitRules,
			},
		},
	});

	return { ...auth, handler: withProblemDetails(auth.handler) };
}
