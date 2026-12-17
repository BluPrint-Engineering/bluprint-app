import type { InvitationMailContent } from "./invitation-mail";

const FONT =
	"'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const LIGHT = {
	page: "#F6F8FB",
	card: "#FFFFFF",
	ring: "rgba(8,24,48,0.10)",
	text: "#081830",
	muted: "#64748B",
	border: "#DDE4ED",
	avatar: "#EBF3FE",
	avatarText: "#0052C2",
	button: "#0068F0",
	buttonText: "#FFFFFF",
};

const DARK_CSS = `
.bp-page{background-color:#122744 !important}
.bp-card{background-color:#0E2340 !important;border-color:rgba(255,255,255,0.12) !important}
.bp-text{color:#EDF1F7 !important}
.bp-muted{color:#94A3B8 !important}
.bp-rows{border-color:rgba(255,255,255,0.12) !important}
.bp-avatar{background-color:#16324F !important;color:#9FCBFF !important}
.bp-button{background-color:#2E8CFF !important;color:#04101F !important}
.bp-logo-light{display:none !important}
.bp-logo-dark{display:block !important;max-height:none !important;overflow:visible !important}`;

const STYLE = `
body{margin:0;padding:0;-webkit-text-size-adjust:100%}
.bp-logo-dark{display:none}
@media (prefers-color-scheme:dark){${DARK_CSS}
}`;

const ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

function escapeHtml(value: string): string {
	return value.replace(/[&<>"']/g, (char) => ESCAPES[char]!);
}

function spacer(): string {
	return `<tr><td height="20" style="height:20px;font-size:0;line-height:0">&nbsp;</td></tr>`;
}

function logo(content: InvitationMailContent): string {
	const img = (src: string) =>
		`<img src="${escapeHtml(src)}" width="87" height="24" alt="BluPrint" style="display:block;border:0;width:87px;height:24px">`;
	return `<tr><td>
<div class="bp-logo-light">${img(content.logoUrl)}</div>
<!--[if !mso]><!--><div class="bp-logo-dark" style="display:none;max-height:0;overflow:hidden">${img(content.darkLogoUrl)}</div><!--<![endif]-->
</td></tr>`;
}

function who(content: InvitationMailContent): string {
	return `<tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="bp-avatar" width="48" height="48" align="center" valign="middle" style="width:48px;height:48px;border-radius:24px;background-color:${LIGHT.avatar};color:${LIGHT.avatarText};font-family:${FONT};font-size:18px;font-weight:600;line-height:48px;text-align:center">${escapeHtml(content.initials)}</td>
<td class="bp-text" style="padding-left:12px;color:${LIGHT.text};font-family:${FONT};font-size:18px;line-height:1.3"><strong style="font-weight:600">${escapeHtml(content.inviterName)}</strong> convidou você para trabalhar no BluPrint.</td>
</tr></table></td></tr>`;
}

function rows(content: InvitationMailContent): string {
	const cell = `font-family:${FONT};font-size:16px;line-height:1.5;vertical-align:top`;
	const lines = content.rows
		.map(
			([label, value], index) =>
				`<tr><td class="bp-muted" style="${cell};color:${LIGHT.muted};white-space:nowrap;padding:${index === 0 ? 0 : 8}px 16px 0 0">${escapeHtml(label)}</td><td class="bp-text" style="${cell};color:${LIGHT.text};font-weight:500;padding-top:${index === 0 ? 0 : 8}px">${escapeHtml(value)}</td></tr>`,
		)
		.join("");
	return `<tr><td class="bp-rows" style="padding:16px 0;border-top:1px solid ${LIGHT.border};border-bottom:1px solid ${LIGHT.border}"><table role="presentation" cellpadding="0" cellspacing="0" border="0">${lines}</table></td></tr>`;
}

function button(content: InvitationMailContent): string {
	return `<tr><td><a class="bp-button" href="${escapeHtml(content.link)}" style="display:block;box-sizing:border-box;height:52px;padding:0 24px;border-radius:10px;background-color:${LIGHT.button};color:${LIGHT.buttonText};font-family:${FONT};font-size:16px;font-weight:500;line-height:52px;text-align:center;text-decoration:none">Aceitar convite</a></td></tr>`;
}

function footer(content: InvitationMailContent): string {
	return `<tr><td class="bp-muted" style="color:${LIGHT.muted};font-family:${FONT};font-size:12px;line-height:1.5">${escapeHtml(content.footer)}</td></tr>`;
}

export function invitationMailHtml(
	subject: string,
	content: InvitationMailContent,
): string {
	const card = [
		logo(content),
		who(content),
		rows(content),
		button(content),
		footer(content),
	].join(spacer());

	return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(subject)}</title>
<style>${STYLE}
</style>
</head>
<body class="bp-page" style="margin:0;padding:0;background-color:${LIGHT.page}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bp-page" style="background-color:${LIGHT.page}"><tr><td align="center" style="padding:20px 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bp-card" style="max-width:560px;background-color:${LIGHT.card};border:1px solid ${LIGHT.ring};border-radius:14px">
<tr><td style="padding:24px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${card}
</table></td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}
