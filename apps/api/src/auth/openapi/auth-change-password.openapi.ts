import {
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	PASSWORD_TOO_GUESSABLE_CODE,
	SESSION_IDLE_SECONDS,
} from "@bluprint/shared";
import type { PathItemObject } from "@nestjs/swagger";
import { problemResponse, tooManyAttempts } from "./problem-responses";

export const CHANGE_PASSWORD = "/api/auth/change-password";

export const changePasswordPath: PathItemObject = {
	post: {
		tags: ["Auth"],
		operationId: "auth_changePassword",
		summary: "Change the signed-in account's password",
		description:
			"Checks the current password, saves the new one and deletes every other session of the account; this device gets a new session and stays signed in. " +
			"A device already signed in keeps reading for up to 5 minutes, while its session cookie cache lasts (docs/adr/0077-sessions-end-after-8-hours-without-use.md). " +
			"`POST /api/auth/verify-password` is closed (404), so this route and sign in are the only ones that check a password over HTTP.",
		requestBody: {
			required: true,
			content: {
				"application/json": {
					schema: {
						type: "object",
						properties: {
							currentPassword: { type: "string" },
							newPassword: {
								type: "string",
								minLength: PASSWORD_MIN_LENGTH,
								maxLength: PASSWORD_MAX_LENGTH,
								description:
									"Same policy as account creation and password reset (docs/adr/0052-password-policy.md).",
							},
							revokeOtherSessions: {
								type: "boolean",
								enum: [true],
								description:
									"Must be `true`: the product always signs the other devices out.",
							},
						},
						required: ["currentPassword", "newPassword", "revokeOtherSessions"],
					},
					example: {
						currentPassword: "luca-de-obra-123",
						newPassword: "luca-de-obra-456",
						revokeOtherSessions: true,
					},
				},
			},
		},
		responses: {
			"200": {
				description:
					"Password saved, the other sessions deleted and a new session created for this device.",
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
								token: { type: "string", nullable: true },
								user: { $ref: "#/components/schemas/BetterAuthUser" },
							},
							required: ["token", "user"],
						},
					},
				},
			},
			"400": problemResponse(
				"The current password is wrong, the new one breaks the policy, or the body is malformed.",
				400,
				{
					invalidPassword: {
						code: "INVALID_PASSWORD",
						detail: "Invalid password",
					},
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
						detail: "revokeOtherSessions must be true",
					},
				},
				CHANGE_PASSWORD,
			),
			"401": problemResponse(
				"No session.",
				401,
				{ unauthenticated: { code: "UNAUTHORIZED", detail: "Unauthorized" } },
				CHANGE_PASSWORD,
			),
			"403": problemResponse(
				"A request with a missing, `null` or untrusted `Origin` — what a non-browser client or a sandboxed iframe sends.",
				403,
				{
					missingOrNullOrigin: {
						code: "MISSING_OR_NULL_ORIGIN",
						detail: "Missing or null Origin",
					},
					invalidOrigin: { code: "INVALID_ORIGIN", detail: "Invalid origin" },
				},
				CHANGE_PASSWORD,
			),
			"429": tooManyAttempts(CHANGE_PASSWORD),
		},
	},
};
