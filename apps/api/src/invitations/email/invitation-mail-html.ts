import { escapeHtml, renderMail } from "../../mail/mail-layout";
import type { InvitationMailContent } from "./invitation-mail";

const FONT =
	"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function inviter(content: InvitationMailContent): string {
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="bp-tag" width="48" height="48" align="center" valign="middle" style="width:48px;height:48px;border-radius:24px;background-color:#EBF3FE;color:#0052C2;font-family:${FONT};font-size:18px;font-weight:600;line-height:48px;text-align:center">${escapeHtml(content.initials)}</td>
<td class="bp-text" style="padding-left:12px;font-family:${FONT};font-size:18px;line-height:26px"><strong style="font-weight:600">${escapeHtml(content.inviterName)}</strong> convidou você para trabalhar no BluPrint.</td>
</tr></table>`;
}

export function invitationMailHtml(
	subject: string,
	content: InvitationMailContent,
): string {
	return renderMail({
		title: subject,
		appUrl: content.appUrl,
		eyebrow: "Convite para a equipe",
		heading: content.organizationName,
		intro: inviter(content),
		tags: content.rows.map(([label, value]) => ({ label, value })),
		buttonLabel: "Aceitar convite",
		link: content.link,
		footerLines: content.footerLines,
	});
}
