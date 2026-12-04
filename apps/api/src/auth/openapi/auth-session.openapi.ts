import type { PathItemObject } from "@nestjs/swagger";

export const SESSION_PATH = "/api/auth/get-session";

export const sessionPath: PathItemObject = {
	get: {
		tags: ["Auth"],
		operationId: "auth_getSession",
		summary: "Current session",
		description:
			"Reads the session from the cookie and returns the user and their session — the only way the web app finds out who is logged in, since the cookie is `httpOnly`. With no session it answers 200 with `null`, not 401: this is a Better Auth route, not a product one.",
		security: [],
		responses: {
			"200": {
				description:
					"A valid session, or `null` with no cookie or an expired one.",
				content: {
					"application/json": {
						schema: {
							nullable: true,
							type: "object",
							properties: {
								session: {
									type: "object",
									properties: {
										id: { type: "string" },
										token: { type: "string" },
										userId: { type: "string" },
										expiresAt: { type: "string", format: "date-time" },
										createdAt: { type: "string", format: "date-time" },
										updatedAt: { type: "string", format: "date-time" },
										ipAddress: { type: "string" },
										userAgent: { type: "string" },
									},
								},
								user: { $ref: "#/components/schemas/BetterAuthUser" },
							},
						},
						examples: {
							noSession: { summary: "No cookie, or expired", value: null },
						},
					},
				},
			},
		},
	},
};
