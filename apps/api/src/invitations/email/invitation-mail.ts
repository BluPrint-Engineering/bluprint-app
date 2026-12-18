import type { DefaultRole } from "@bluprint/shared";
import type { MailMessage } from "../../mail/mail-message";
import { invitationMailHtml } from "./invitation-mail-html";
import { invitationLink } from "../invitation-token";

export const INVITATION_TEMPLATE = "invitation";

const ROLE_LABELS: Record<DefaultRole, string> = {
	admin: "Admin",
	manager: "Gerente",
	assistant: "Assistente",
};

const VALID_UNTIL = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit",
	month: "2-digit",
	timeZone: "America/Sao_Paulo",
});

export interface InvitationMailData {
	invitationId: string;
	sendCount: number;
	to: string;
	token: string;
	inviterName: string;
	organizationName: string;
	role: DefaultRole;
	projectNames: string[];
	expiresAt: Date;
}

export interface InvitationMailContent {
	inviterName: string;
	initials: string;
	organizationName: string;
	rows: [label: string, value: string][];
	link: string;
	footerLines: string[];
	appUrl: string;
}

export function invitationKey(invitationId: string, sendCount: number) {
	return `invitation/${invitationId}/${sendCount}`;
}

export function initialsOf(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean);
	const first = words[0]?.[0] ?? "";
	const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
	return `${first}${last}`.toLocaleUpperCase("pt-BR");
}

function projectsLine(data: InvitationMailData): string | undefined {
	if (data.role === "admin") return "Todas as obras";
	return data.projectNames.length > 0
		? data.projectNames.join(", ")
		: undefined;
}

function contentOf(
	data: InvitationMailData,
	appUrl: string,
): InvitationMailContent {
	const base = appUrl.replace(/\/+$/, "");
	const projects = projectsLine(data);
	const rows: [string, string][] = [["Papel", ROLE_LABELS[data.role]]];
	if (projects !== undefined) rows.push(["Obras", projects]);

	return {
		inviterName: data.inviterName,
		initials: initialsOf(data.inviterName),
		organizationName: data.organizationName,
		rows,
		link: invitationLink(base, data.token),
		footerLines: [
			`Vale até ${VALID_UNTIL.format(data.expiresAt)}.`,
			"O link funciona uma vez.",
			"Se não esperava este convite, ignore este e-mail.",
		],
		appUrl: base,
	};
}

function invitationMailText(content: InvitationMailContent): string {
	return [
		`${content.inviterName} convidou você para trabalhar no BluPrint.`,
		[["Construtora", content.organizationName], ...content.rows]
			.map(([label, value]) => `${label}: ${value}`)
			.join("\n"),
		`Aceitar convite: ${content.link}`,
		content.footerLines.join("\n"),
	].join("\n\n");
}

export function invitationMail(
	data: InvitationMailData,
	appUrl: string,
): MailMessage {
	const content = contentOf(data, appUrl);
	const subject = `${data.inviterName} convidou você para a ${data.organizationName}`;

	return {
		to: data.to,
		subject,
		html: invitationMailHtml(subject, content),
		text: invitationMailText(content),
		idempotencyKey: invitationKey(data.invitationId, data.sendCount),
		template: INVITATION_TEMPLATE,
	};
}
