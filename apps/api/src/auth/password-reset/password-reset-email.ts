import { escapeHtml, renderMail } from "../../mail/mail-layout";
import type { MailMessage } from "../../mail/mail-message";

const PASSWORD_RESET_SUBJECT = "Criar uma senha nova no BluPrint";
const PASSWORD_RESET_TITLE = "Senha nova";
const PASSWORD_RESET_BUTTON = "Criar senha nova";
const PASSWORD_RESET_FOOTER = [
	"Vale 1 hora.",
	"Se não pediu, ignore este e-mail.",
	"A sua senha continua a mesma.",
];

export interface PasswordResetEmailInput {
	email: string;
	link: string;
	appUrl: string;
}

function html({ email, link, appUrl }: PasswordResetEmailInput): string {
	return renderMail({
		title: PASSWORD_RESET_SUBJECT,
		appUrl,
		heading: PASSWORD_RESET_TITLE,
		intro: `Para a conta <strong style="font-weight:600">${escapeHtml(email)}</strong>.`,
		buttonLabel: PASSWORD_RESET_BUTTON,
		link,
		footerLines: PASSWORD_RESET_FOOTER,
	});
}

function text({ email, link }: PasswordResetEmailInput): string {
	return `${PASSWORD_RESET_TITLE}

Para a conta ${email}.

${PASSWORD_RESET_BUTTON}: ${link}

${PASSWORD_RESET_FOOTER.join("\n")}
`;
}

export function passwordResetEmail(
	input: PasswordResetEmailInput,
): Pick<MailMessage, "subject" | "html" | "text"> {
	return {
		subject: PASSWORD_RESET_SUBJECT,
		html: html(input),
		text: text(input),
	};
}
