import { SESSION_IDLE_SECONDS } from "@bluprint/shared";
import type { PathItemObject } from "@nestjs/swagger";
import { problemResponse, tooManyAttempts } from "./problem-responses";

export const SIGN_IN = "/api/auth/sign-in/email";

export const signInPath: PathItemObject = {
	post: {
		tags: ["Auth"],
		operationId: "auth_signInEmail",
		summary: "Sign in (email and password)",
		description:
			"Authenticates with email and password and returns a new session, writing the cookie over any previous one.",
		security: [],
		requestBody: {
			required: true,
			content: {
				"application/json": {
					schema: {
						type: "object",
						properties: {
							email: { type: "string", format: "email" },
							password: { type: "string" },
						},
						required: ["email", "password"],
					},
					example: {
						email: "lucamandelli@example.com",
						password: "luca-de-obra-123",
					},
				},
			},
		},
		responses: {
			"200": {
				description: "Authenticated; the session cookie is renewed.",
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
								redirect: { type: "boolean" },
								token: { type: "string" },
								user: { $ref: "#/components/schemas/BetterAuthUser" },
							},
							required: ["redirect", "token", "user"],
						},
					},
				},
			},
			"401": problemResponse(
				"Wrong password, or an email that does not exist.",
				401,
				{
					invalidCredentials: {
						code: "INVALID_EMAIL_OR_PASSWORD",
						detail: "Invalid email or password",
					},
				},
				SIGN_IN,
			),
			"403": problemResponse(
				"A cookie-bearing request with a missing, `null` or untrusted `Origin` — what a non-browser client or a sandboxed iframe sends.",
				403,
				{
					missingOrNullOrigin: {
						code: "MISSING_OR_NULL_ORIGIN",
						detail: "Missing or null Origin",
					},
					invalidOrigin: { code: "INVALID_ORIGIN", detail: "Invalid origin" },
				},
				SIGN_IN,
			),
			"429": tooManyAttempts(SIGN_IN),
		},
	},
};
