import {
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	PASSWORD_TOO_GUESSABLE_CODE,
	SESSION_IDLE_SECONDS,
} from "@bluprint/shared";
import type { PathItemObject } from "@nestjs/swagger";
import { problemResponse, tooManyAttempts } from "./problem-responses";

export const SIGN_UP = "/api/auth/sign-up/email";

export const signUpPath: PathItemObject = {
	post: {
		tags: ["Auth"],
		operationId: "auth_signUpEmail",
		summary: "Sign up (email and password)",
		description:
			"Creates the account and returns the session in the same response — there is no email verification step. It is the only way an account is created today; the finished product creates accounts from invitations (#11).\n\n" +
			"**The same request creates the whole tenant.** Along with the user come that person's organization, a membership with default role `admin`, and one license of 500 units, seeded server-side in the same request — no second client call does this.",
		security: [],
		requestBody: {
			required: true,
			content: {
				"application/json": {
					schema: {
						type: "object",
						properties: {
							email: { type: "string", format: "email" },
							password: {
								type: "string",
								minLength: PASSWORD_MIN_LENGTH,
								maxLength: PASSWORD_MAX_LENGTH,
								description:
									"Refused when easy to guess (a common password, a sequence, or one whose core is BluPrint's name or the person's own name or e-mail) or found in a breach on Have I Been Pwned. No composition rules (docs/adr/0052-password-policy.md).",
							},
							name: { type: "string" },
						},
						required: ["email", "password", "name"],
					},
					example: {
						email: "lucamandelli@example.com",
						password: "luca-de-obra-123",
						name: "Luca CTO",
					},
				},
			},
		},
		responses: {
			"200": {
				description:
					"Account created; the tenant is seeded and the session cookie is set.",
				headers: {
					"Set-Cookie": {
						description: `\`better-auth.session_token\`, \`httpOnly\`, \`SameSite=Lax\`, \`Max-Age=${SESSION_IDLE_SECONDS}\` (8 hours).`,
						schema: { type: "string" },
					},
				},
				content: {
					"application/json": {
						schema: {
							type: "object",
							properties: {
								token: { type: "string" },
								user: { $ref: "#/components/schemas/BetterAuthUser" },
							},
							required: ["token", "user"],
						},
					},
				},
			},
			"400": problemResponse(
				"The body failed Better Auth's own validation, or the password breaks the policy: outside 8–64 characters, easy to guess, or breached.",
				400,
				{
					passwordTooShort: {
						code: "PASSWORD_TOO_SHORT",
						detail: "Password too short",
					},
					passwordTooLong: {
						code: "PASSWORD_TOO_LONG",
						detail: "Password too long",
					},
					passwordTooGuessable: {
						code: PASSWORD_TOO_GUESSABLE_CODE,
						detail: "Password is too easy to guess",
					},
					passwordCompromised: {
						code: "PASSWORD_COMPROMISED",
						detail:
							"The password you entered has been compromised. Please choose a different password.",
					},
					invalidBody: {
						code: "VALIDATION_FAILED",
						detail: "[body.email] Invalid email address",
					},
				},
				SIGN_UP,
			),
			"403": problemResponse(
				"Two unrelated causes share this status — read `code` before touching the `Origin` header. `SELF_SIGNUP_DISABLED`: `ALLOW_SELF_SIGNUP` is off on the server (docs/adr/0011-self-signup-is-scaffolding.md). `MISSING_OR_NULL_ORIGIN`: a cookie-bearing request with no `Origin`, what a non-browser client sends.",
				403,
				{
					selfSignupDisabled: {
						code: "SELF_SIGNUP_DISABLED",
						detail: "Self-service sign-up is disabled",
					},
					missingOrNullOrigin: {
						code: "MISSING_OR_NULL_ORIGIN",
						detail: "Missing or null Origin",
					},
				},
				SIGN_UP,
			),
			"422": problemResponse(
				"Email already registered.",
				422,
				{
					userAlreadyExists: {
						code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
						detail: "User already exists. Use another email.",
					},
				},
				SIGN_UP,
			),
			"429": tooManyAttempts(SIGN_UP),
			"500": problemResponse(
				"The breach check could not reach Have I Been Pwned, or it answered an error, so no account was created; retry later. No `code`: the detail varies. It fails closed on purpose (docs/adr/0052-password-policy.md).",
				500,
				{
					breachCheckUnreachable: {
						detail: "Failed to check password. Please try again later.",
					},
					breachCheckAnsweredError: {
						detail: "Failed to check password. Status: 503",
					},
				},
				SIGN_UP,
			),
		},
	},
};
