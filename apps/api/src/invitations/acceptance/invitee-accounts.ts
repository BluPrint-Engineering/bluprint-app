import {
	ACCOUNT_ALREADY_EXISTS,
	PASSWORD_TOO_GUESSABLE_CODE,
} from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { isAPIError } from "better-auth/api";
import type { createAuth } from "../../auth/auth";
import { ProblemException } from "../../common/problems/problem.exception";
import { InvitationAcceptanceRepository } from "./invitation-acceptance.repository";

type Auth = ReturnType<typeof createAuth>;

export interface NewAccount {
	userId: string;
	cookies: string[];
}

@Injectable()
export class InviteeAccounts {
	constructor(
		private readonly auth: AuthService<Auth>,
		private readonly invitations: InvitationAcceptanceRepository,
	) {}

	async create(body: {
		email: string;
		name: string;
		password: string;
	}): Promise<NewAccount> {
		try {
			const { headers, response } = await this.auth.instance.api.signUpEmail({
				body,
				returnHeaders: true,
			});
			return { userId: response.user.id, cookies: headers.getSetCookie() };
		} catch (error) {
			throw await this.translated(error, body.email);
		}
	}

	private async translated(error: unknown, email: string): Promise<unknown> {
		if (!isAPIError(error)) return error;
		const codes = this.auth.instance.$ERROR_CODES;
		const code = error.body?.code;
		const passwordCodes: string[] = [
			codes.PASSWORD_TOO_SHORT.code,
			codes.PASSWORD_TOO_LONG.code,
			codes.PASSWORD_COMPROMISED.code,
			PASSWORD_TOO_GUESSABLE_CODE,
		];
		if (code !== undefined && passwordCodes.includes(code)) {
			return new ProblemException({
				status: 400,
				code,
				detail: error.body?.message,
			});
		}
		// a sign-up racing another for the same e-mail loses on the unique index, which Better Auth reports only as FAILED_TO_CREATE_USER
		const lostRace =
			code === codes.FAILED_TO_CREATE_USER.code &&
			(await this.invitations.accountExists(email));
		if (code === codes.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL.code || lostRace) {
			return new ProblemException({
				status: 409,
				code: ACCOUNT_ALREADY_EXISTS,
				detail: "The invited e-mail already has an account.",
			});
		}
		return error;
	}
}
