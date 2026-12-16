import { randomUUID } from "node:crypto";
import { MailMessage } from "../../src/mail/mail-message";

export const INVITE_LINK =
	"https://bluprint.app.br/convite/7f3c9a1e2b4d4c8fa0b1c2d3e4f5a6b7";

export function inviteMessage(
	overrides: Partial<MailMessage> = {},
): MailMessage {
	return {
		to: "maria.souza@construtorahorizonte.com.br",
		subject: "Ana Lima convidou você para a Construtora Horizonte",
		html: `<p><strong>Ana Lima</strong> convidou você para trabalhar no BluPrint.</p><p><a href="${INVITE_LINK}">Aceitar convite</a></p>`,
		text: `Ana Lima convidou você para trabalhar no BluPrint.\n\nAceitar convite: ${INVITE_LINK}`,
		idempotencyKey: `invitation/${randomUUID()}/send/1`,
		template: "invitation",
		...overrides,
	};
}
