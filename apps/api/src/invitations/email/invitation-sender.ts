import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../lib/env";
import { MailSendError } from "../../mail/mail-message";
import { MailService } from "../../mail/mail.service";
import {
	InvitationContextRepository,
	type InvitationNames,
} from "../invitation-context.repository";
import { invitationMail, type InvitationMailData } from "./invitation-mail";
import { InvitationProjectsRepository } from "../invitation-projects.repository";
import {
	type InvitationRow,
	InvitationsRepository,
} from "../invitations.repository";

export type SendOutcome = "sent" | "refused" | "provider_down";

function outcomeOf(error: unknown): SendOutcome {
	return error instanceof MailSendError && error.reason === "rejected"
		? "refused"
		: "provider_down";
}

@Injectable()
export class InvitationSender {
	constructor(
		private readonly mail: MailService,
		private readonly invitations: InvitationsRepository,
		private readonly projects: InvitationProjectsRepository,
		private readonly context: InvitationContextRepository,
		private readonly config: ConfigService<Env, true>,
	) {}

	async prepare(
		entries: { row: InvitationRow; token: string }[],
	): Promise<InvitationMailData[]> {
		const live = await this.projects.liveRowsOf(
			entries.map(({ row }) => row.id),
		);
		const names = new Map<string, InvitationNames>();
		const data: InvitationMailData[] = [];
		for (const { row, token } of entries) {
			const found =
				names.get(row.invitedBy) ??
				(await this.context.namesFor(row.invitedBy, row.organizationId));
			names.set(row.invitedBy, found);
			data.push({
				invitationId: row.id,
				sendCount: row.sendCount,
				to: row.email,
				token,
				...found,
				role: row.role,
				projectNames: live
					.filter(({ invitationId }) => invitationId === row.id)
					.map(({ name }) => name),
				expiresAt: row.expiresAt,
			});
		}
		return data;
	}

	async send(data: InvitationMailData): Promise<SendOutcome> {
		const appUrl = this.config.get("APP_URL", { infer: true });
		try {
			await this.mail.send(invitationMail(data, appUrl));
		} catch (error) {
			return outcomeOf(error);
		}
		await this.invitations.markSent(data.invitationId, data.sendCount);
		return "sent";
	}

	async sendInOrder(batch: InvitationMailData[]): Promise<Set<string>> {
		const sent = new Set<string>();
		for (const data of batch) {
			const outcome = await this.send(data);
			if (outcome === "provider_down") break;
			if (outcome === "sent") sent.add(data.invitationId);
		}
		return sent;
	}
}
