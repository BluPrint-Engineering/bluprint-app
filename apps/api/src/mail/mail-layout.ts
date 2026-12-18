const FONT =
	"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const BAND_COLOR = "#0068F0";

const COLORS = {
	page: "#F6F8FB",
	card: "#FFFFFF",
	ring: "rgba(8,24,48,0.10)",
	text: "#081830",
	eyebrow: "#0052C2",
	footer: "#47566B",
	tag: "#EBF3FE",
	tagText: "#0052C2",
	button: "#0068F0",
	buttonText: "#FFFFFF",
};

const STYLE = `
body{margin:0;padding:0;-webkit-text-size-adjust:100%}
.bp-button-cell{display:block}
@media (min-width:480px){
.bp-button-cell{display:inline-block !important}
.bp-button{display:inline-block !important;padding:0 40px !important}
.bp-body{padding:32px 40px 36px !important}
}
@media (prefers-color-scheme:dark){
.bp-page{background-color:#122744 !important}
.bp-card{background-color:#0E2340 !important;border-color:rgba(255,255,255,0.12) !important}
.bp-text{color:#EDF1F7 !important}
.bp-eyebrow{color:#9FCBFF !important}
.bp-footer{color:#B4C0D0 !important}
.bp-tag{background-color:#16324F !important;color:#9FCBFF !important}
.bp-button{background-color:#2E8CFF !important;color:#04101F !important}
}`;

const ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

export function escapeHtml(value: string): string {
	return value.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}

export interface MailTag {
	label: string;
	value: string;
}

export interface MailLayout {
	title: string;
	appUrl: string;
	heading: string;
	eyebrow?: string;
	intro: string;
	tags?: MailTag[];
	buttonLabel: string;
	link: string;
	footerLines: string[];
}

function gap(height: number): string {
	return `<tr><td height="${height}" style="height:${height}px;font-size:0;line-height:0">&nbsp;</td></tr>`;
}

function band(appUrl: string): string {
	const src = escapeHtml(`${appUrl.replace(/\/+$/, "")}/brand/email-band.jpg`);
	return `<tr><td bgcolor="${BAND_COLOR}" style="background-color:${BAND_COLOR};font-size:0;line-height:0"><img src="${src}" width="600" alt="BluPrint" style="display:block;border:0;width:100%;max-width:600px;height:auto"></td></tr>`;
}

function eyebrow(text: string): string {
	return `<tr><td class="bp-eyebrow" style="color:${COLORS.eyebrow};font-family:${FONT};font-size:14px;font-weight:600;line-height:20px">${escapeHtml(text)}</td></tr>${gap(8)}`;
}

function heading(text: string): string {
	return `<tr><td class="bp-text" style="color:${COLORS.text};font-family:${FONT};font-size:28px;font-weight:700;line-height:34px">${escapeHtml(text)}</td></tr>`;
}

function tags(items: MailTag[]): string {
	const pills = items
		.map(
			({ label, value }) =>
				`<span class="bp-tag" style="display:inline-block;margin:0 8px 8px 0;padding:6px 14px;border-radius:999px;background-color:${COLORS.tag};color:${COLORS.tagText};font-family:${FONT};font-size:14px;line-height:20px">${escapeHtml(label)}: <strong style="font-weight:700">${escapeHtml(value)}</strong></span>`,
		)
		.join("");
	return `<tr><td style="font-size:0;line-height:0">${pills}</td></tr>`;
}

function button(label: string, link: string): string {
	return `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="bp-button-cell" align="center"><a class="bp-button" href="${escapeHtml(link)}" style="display:block;box-sizing:border-box;height:52px;padding:0 24px;border-radius:10px;background-color:${COLORS.button};color:${COLORS.buttonText};font-family:${FONT};font-size:16px;font-weight:600;line-height:52px;text-align:center;text-decoration:none">${escapeHtml(label)}</a></td></tr></table></td></tr>`;
}

function footer(lines: string[]): string {
	const rows = lines
		.map(
			(line, index) =>
				`<tr><td class="bp-footer" style="padding-top:${index === 0 ? 0 : 8}px;color:${COLORS.footer};font-family:${FONT};font-size:14px;line-height:20px">${escapeHtml(line)}</td></tr>`,
		)
		.join("");
	return `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table></td></tr>`;
}

export function renderMail(layout: MailLayout): string {
	const parts = [
		...(layout.eyebrow === undefined ? [] : [eyebrow(layout.eyebrow)]),
		heading(layout.heading),
		gap(20),
		`<tr><td class="bp-text" style="color:${COLORS.text};font-family:${FONT};font-size:18px;line-height:26px">${layout.intro}</td></tr>`,
		...(layout.tags === undefined || layout.tags.length === 0
			? []
			: [gap(20), tags(layout.tags)]),
		gap(28),
		button(layout.buttonLabel, layout.link),
		gap(28),
		footer(layout.footerLines),
	].join("");

	return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(layout.title)}</title>
<style>${STYLE}
</style>
</head>
<body class="bp-page" style="margin:0;padding:0;background-color:${COLORS.page}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bp-page" style="background-color:${COLORS.page}"><tr><td align="center" style="padding:20px 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bp-card" style="max-width:600px;background-color:${COLORS.card};border:1px solid ${COLORS.ring};border-radius:14px;border-collapse:separate;overflow:hidden">
${band(layout.appUrl)}
<tr><td class="bp-body" style="padding:28px 20px 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${parts}
</table></td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}
