import { z } from "zod";
import { defaultRoleSchema, effectiveRoleSchema } from "../roles.js";

export const invitationProjectSchema = z.object({
	projectId: z.uuid().meta({ description: "The project's id." }),
	name: z.string().meta({
		description: "The project's name.",
		example: "Residencial Aurora",
	}),
	role: effectiveRoleSchema.meta({
		description: "The role the person gets on this project on accepting.",
	}),
});

export const invitationSchema = z.object({
	id: z.uuid().meta({ description: "The invitation's id." }),
	email: z.string().meta({
		description: "The invited e-mail, trimmed and lowercased.",
		example: "maria.souza@construtorahorizonte.com.br",
	}),
	role: defaultRoleSchema.meta({
		description:
			"The invitation's default role: the highest role any request for this e-mail asked for.",
	}),
	status: z.enum(["pending", "cancelled"]).meta({
		description:
			"Always `pending` in the lists. After cancelling or undoing a cancellation, how the invitation ended up: a manager's cancellation leaves it `pending` while another project, or a general invitation, keeps it.",
	}),
	projects: z.array(invitationProjectSchema).meta({
		description:
			"The projects still on the invitation, by name. On a project's list, only that project. Empty on an `admin` invitation, which reaches every project, and on a general invitation with no project.",
	}),
	expiresAt: z.iso.datetime().meta({
		description:
			"When the link stops working, 7 days after it was last sent. A pending invitation past this moment is expired, and Resend gives it 7 more days.",
	}),
	sent: z.boolean().meta({
		description:
			"Whether the e-mail with the current link went out. `false` shows the invitation as not sent, with Resend.",
	}),
	canManage: z.boolean().meta({
		description:
			"Whether the caller may resend and cancel it: always for the admin; for a manager, only an invitation where they put a project they still manage, and on a project's list, only when they put that project.",
	}),
});

export const invitationListSchema = z.object({
	invitations: z.array(invitationSchema).meta({
		description:
			"The pending invitations, newest first: within their 7 days, expired and not sent alike.",
	}),
});

export type InvitationProject = z.infer<typeof invitationProjectSchema>;
export type Invitation = z.infer<typeof invitationSchema>;
export type InvitationList = z.infer<typeof invitationListSchema>;
