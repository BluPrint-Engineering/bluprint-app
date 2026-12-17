import type { BetterAuthOptions } from "better-auth";
import { APIError, type createAuthMiddleware } from "better-auth/api";
import { CHANGE_PASSWORD_PATH } from "../auth-paths";

const MINUTE = 60;
export const CHANGE_PASSWORD_ATTEMPTS_PER_MINUTE = 5;

type RateLimitRules = NonNullable<
	NonNullable<BetterAuthOptions["rateLimit"]>["customRules"]
>;
type AuthMiddlewareContext = Parameters<
	Parameters<typeof createAuthMiddleware>[0]
>[0];

/** The product rule is to drop every other device on a change, so the API enforces it instead of trusting the app (ADR 0010). */
export function requireRevokeOtherSessions(ctx: AuthMiddlewareContext): void {
	if (ctx.path !== CHANGE_PASSWORD_PATH) return;
	const revoke =
		typeof ctx.body === "object" && ctx.body !== null
			? (ctx.body as Record<string, unknown>).revokeOtherSessions
			: undefined;
	if (revoke !== true) {
		throw new APIError("BAD_REQUEST", {
			message: "revokeOtherSessions must be true",
			code: "VALIDATION_FAILED",
		});
	}
}

export const changePasswordRateLimitRules: RateLimitRules = {
	// spelled out: the library's own default for this path is stricter and invisible (3/10s)
	[CHANGE_PASSWORD_PATH]: {
		window: MINUTE,
		max: CHANGE_PASSWORD_ATTEMPTS_PER_MINUTE,
	},
};
