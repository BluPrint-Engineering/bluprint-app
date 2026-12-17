import type { InvitationSignUp } from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { hashInvitationToken } from "../invitation-token";
import { InvitationAcceptanceRepository } from "./invitation-acceptance.repository";
import { InvitationAcceptanceWriter } from "./invitation-acceptance-writer";
import { requireOpen, invitationNotOpen } from "./invitation-link";
import { InviteeAccounts } from "./invitee-accounts";

@Injectable()
export class InvitationSignUpService {
	constructor(
		private readonly invitations: InvitationAcceptanceRepository,
		private readonly accounts: InviteeAccounts,
		private readonly writer: InvitationAcceptanceWriter,
	) {}

	async signUp({ token, name, password }: InvitationSignUp): Promise<string[]> {
		const tokenHash = hashInvitationToken(token);
		const row = await this.invitations.findByTokenHash(tokenHash);
		if (!row) throw invitationNotOpen();
		requireOpen(row);

		const account = await this.accounts.create({
			email: row.email,
			name,
			password,
		});
		try {
			await this.writer.accept(row.id, account.userId, {
				kind: "link",
				tokenHash,
			});
		} catch (error) {
			await this.invitations.deleteAccount(account.userId);
			throw error;
		}
		return account.cookies;
	}
}
