import type {
	ComponentsObject,
	PathsObject,
	SchemaObject,
} from "@nestjs/swagger";
import {
	CHANGE_PASSWORD,
	changePasswordPath,
} from "./auth-change-password.openapi";
import {
	REQUEST_PASSWORD_RESET,
	RESET_PASSWORD,
	requestPasswordResetPath,
	resetPasswordPath,
} from "./auth-password-reset.openapi";
import { SIGN_IN, signInPath } from "./auth-sign-in.openapi";
import { SESSION_PATH, sessionPath } from "./auth-session.openapi";

// hand-documented: @nestjs/swagger never scans Better Auth's routes; openapi.int-spec.ts fails on a renamed path
const userSchema: SchemaObject = {
	type: "object",
	description: "The signed-in account.",
	properties: {
		id: { type: "string" },
		name: { type: "string" },
		email: { type: "string", format: "email" },
		emailVerified: {
			type: "boolean",
			description:
				"True for an account created from an invitation link, which proves the e-mail; false otherwise, since Better Auth's own email verification is out (docs/adr/0010-self-hosted-better-auth.md).",
		},
		image: { type: "string", nullable: true },
		createdAt: { type: "string", format: "date-time" },
		updatedAt: { type: "string", format: "date-time" },
		isPlatformAdmin: {
			type: "boolean",
			description:
				"True only for the BluPrint platform admin. No request sets it: the field is `input: false` on the server.",
		},
	},
	required: [
		"id",
		"name",
		"email",
		"emailVerified",
		"createdAt",
		"updatedAt",
		"isPlatformAdmin",
	],
};

export const authSchemas: ComponentsObject["schemas"] = {
	BetterAuthUser: userSchema,
};

export const authPaths: PathsObject = {
	[SIGN_IN]: signInPath,
	[SESSION_PATH]: sessionPath,
	[REQUEST_PASSWORD_RESET]: requestPasswordResetPath,
	[RESET_PASSWORD]: resetPasswordPath,
	[CHANGE_PASSWORD]: changePasswordPath,
};
