import type { MailMessage } from "../../mail/mail-message";

const PASSWORD_RESET_SUBJECT = "Criar uma senha nova no BluPrint";
const PASSWORD_RESET_TITLE = "Senha nova";
const PASSWORD_RESET_BUTTON = "Criar senha nova";
const PASSWORD_RESET_FOOTER =
	"Vale 1 hora. Não pediu? Ignore este e-mail; a sua senha continua a mesma.";

const FONT =
	"-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const LIGHT = {
	page: "#F6F8FB",
	card: "#FFFFFF",
	hairline: "#E6E8EA",
	title: "#081830",
	muted: "#64748B",
	button: "#0068F0",
	buttonText: "#FFFFFF",
};

const DARK = {
	page: "#122744",
	card: "#0E2340",
	hairline: "#2B3D57",
	title: "#EDF1F7",
	muted: "#94A3B8",
	button: "#2E8CFF",
	buttonText: "#04101F",
};

const DARK_SCHEME_STYLE = `
.logo-dark { display: none; }
@media (prefers-color-scheme: dark) {
  .page { background-color: ${DARK.page} !important; }
  .card { background-color: ${DARK.card} !important; border-color: ${DARK.hairline} !important; }
  .title { color: ${DARK.title} !important; }
  .muted { color: ${DARK.muted} !important; }
  .button { background-color: ${DARK.button} !important; color: ${DARK.buttonText} !important; }
  .logo-light { display: none !important; }
  .logo-dark { display: block !important; }
}`;

const HTML_ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

function escapeHtml(value: string): string {
	return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

export interface PasswordResetEmailInput {
	email: string;
	link: string;
	appUrl: string;
}

function logos(appUrl: string): string {
	const light = escapeHtml(new URL("/brand/logo-lockup.png", appUrl).href);
	const dark = escapeHtml(new URL("/brand/logo-lockup-white.png", appUrl).href);
	return `<img class="logo-light" src="${light}" width="87" height="24" alt="BluPrint" style="display:block;border:0;outline:none;">
<!--[if !mso]><!--><img class="logo-dark" src="${dark}" width="87" height="24" alt="BluPrint" style="display:none;border:0;outline:none;"><!--<![endif]-->`;
}

function button(link: string): string {
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border-collapse:separate;">
<tr><td align="center" class="button" style="border-radius:10px;background-color:${LIGHT.button};">
<a class="button" href="${escapeHtml(link)}" style="display:block;padding:15px 20px;border-radius:10px;background-color:${LIGHT.button};color:${LIGHT.buttonText};font-family:${FONT};font-size:18px;line-height:22px;font-weight:500;text-decoration:none;">${PASSWORD_RESET_BUTTON}</a>
</td></tr>
</table>`;
}

function html({ email, link, appUrl }: PasswordResetEmailInput): string {
	return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${PASSWORD_RESET_SUBJECT}</title>
<style>${DARK_SCHEME_STYLE}
</style>
</head>
<body class="page" style="margin:0;padding:0;background-color:${LIGHT.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="page" style="background-color:${LIGHT.page};">
<tr><td align="center" style="padding:20px 12px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card" style="max-width:560px;background-color:${LIGHT.card};border:1px solid ${LIGHT.hairline};border-radius:14px;border-collapse:separate;">
<tr><td style="padding:24px 20px;font-family:${FONT};">
${logos(appUrl)}
<h1 class="title" style="margin:20px 0 0;font-family:${FONT};font-size:22px;line-height:28px;font-weight:600;color:${LIGHT.title};">${PASSWORD_RESET_TITLE}</h1>
<p class="muted" style="margin:20px 0 0;font-family:${FONT};font-size:14px;line-height:21px;color:${LIGHT.muted};">${escapeHtml(email)}</p>
${button(link)}
<p class="muted" style="margin:20px 0 0;font-family:${FONT};font-size:12px;line-height:18px;color:${LIGHT.muted};">${PASSWORD_RESET_FOOTER}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}

function text({ email, link }: PasswordResetEmailInput): string {
	return `${PASSWORD_RESET_TITLE}

${email}

${PASSWORD_RESET_BUTTON}: ${link}

${PASSWORD_RESET_FOOTER}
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
