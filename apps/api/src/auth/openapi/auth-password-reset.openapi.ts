import {
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	PASSWORD_TOO_GUESSABLE_CODE,
} from "@bluprint/shared";
import type { PathItemObject } from "@nestjs/swagger";
import {
	RESET_LINK_SECONDS,
	RESET_REQUESTS_PER_HOUR,
} from "../password-reset/password-reset-options";
import { problemResponse } from "./problem-responses";

export const REQUEST_PASSWORD_RESET = "/api/auth/request-password-reset";
export const RESET_PASSWORD = "/api/auth/reset-password";

const RESET_LINK_HOURS = RESET_LINK_SECONDS / 3600;

export const requestPasswordResetPath: PathItemObject = {
	post: {
		tags: ["Auth"],
		operationId: "auth_requestPasswordReset",
		summary: "Request a password reset link",
		description:
			`Emails a link to \`{APP_URL}/reset-password/<token>\` that works once, for ${RESET_LINK_HOURS} hour. ` +
			"The answer is the same whether or not an account has that email, and it does not wait for the email to go out: a failed send only reaches the server log.",
		security: [],
		requestBody: {
			required: true,
			content: {
				"application/json": {
					schema: {
						type: "object",
						properties: { email: { type: "string", format: "email" } },
						required: ["email"],
					},
					example: { email: "lucamandelli@example.com" },
				},
			},
		},
		responses: {
			"200": {
				description:
					"Always this body, for an existing account or not; an email goes out only for an existing one.",
				content: {
					"application/json": {
						schema: {
							type: "object",
							properties: {
								status: { type: "boolean", enum: [true] },
								message: { type: "string" },
							},
							required: ["status", "message"],
						},
						example: {
							status: true,
							message:
								"If this email exists in our system, check your email for the reset link",
						},
					},
				},
			},
			"400": problemResponse(
				"The body failed Better Auth's own validation.",
				400,
				{
					invalidBody: {
						code: "VALIDATION_FAILED",
						detail: "[body.email] Invalid email address",
					},
				},
				REQUEST_PASSWORD_RESET,
			),
			"429": problemResponse(
				`More than ${RESET_REQUESTS_PER_HOUR} requests from the same IP within an hour of the last accepted one. \`X-Retry-After\` holds the seconds left. The count lives in the API's memory and resets when it restarts.`,
				429,
				{
					rateLimited: { detail: "Too many requests. Please try again later." },
				},
				REQUEST_PASSWORD_RESET,
			),
		},
	},
};

export const resetPasswordPath: PathItemObject = {
	post: {
		tags: ["Auth"],
		operationId: "auth_resetPassword",
		summary: "Set a new password with a reset link",
		description:
			"Saves the new password and spends the link. It does not sign in: the answer sets no cookie, and the person signs in with the new password. " +
			"Every session of the account is deleted; a device already signed in keeps reading for up to 5 minutes, while its session cookie cache lasts (docs/adr/0077-sessions-end-after-8-hours-without-use.md).",
		security: [],
		requestBody: {
			required: true,
			content: {
				"application/json": {
					schema: {
						type: "object",
						properties: {
							token: {
								type: "string",
								description: "The last path segment of the emailed link.",
							},
							newPassword: {
								type: "string",
								minLength: PASSWORD_MIN_LENGTH,
								maxLength: PASSWORD_MAX_LENGTH,
								description:
									"Same policy as account creation and password change (docs/adr/0052-password-policy.md). A guessable password is refused before the link is spent; a breached one spends it.",
							},
						},
						required: ["token", "newPassword"],
					},
					example: {
						token: "pR4mXq9ZtL2vB7nK1sW8cD3f",
						newPassword: "luca-de-obra-456",
					},
				},
			},
		},
		responses: {
			"200": {
				description:
					"Password saved and every session of the account deleted. No `Set-Cookie`.",
				content: {
					"application/json": {
						schema: {
							type: "object",
							properties: { status: { type: "boolean", enum: [true] } },
							required: ["status"],
						},
						example: { status: true },
					},
				},
			},
			"400": problemResponse(
				"The link is expired, already used or unknown, the password breaks the policy, or the body is malformed.",
				400,
				{
					invalidToken: { code: "INVALID_TOKEN", detail: "Invalid token" },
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
						detail:
							"[body.newPassword] Invalid input: expected string, received undefined",
					},
				},
				RESET_PASSWORD,
			),
			"500": problemResponse(
				"The breach check could not reach Have I Been Pwned, or it answered an error; the link is already spent. No `code`: the detail varies (docs/adr/0052-password-policy.md).",
				500,
				{
					breachCheckUnreachable: {
						detail: "Failed to check password. Please try again later.",
					},
				},
				RESET_PASSWORD,
			),
		},
	},
};
