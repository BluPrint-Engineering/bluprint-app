import { z } from "zod";
import {
	PERSON_NAME_MAX_LENGTH,
	PERSON_NAME_MIN_LENGTH,
	personNameSchema,
} from "../people/person-name.js";
import { defaultRoleSchema, effectiveRoleSchema } from "../roles.js";

export const INVITATION_TOKEN_MAX_LENGTH = 256;

export const invitationLinkStates = [
	"open",
	"expired",
	"used",
	"cancelled",
] as const;

export const invitationViewers = [
	"anonymous",
	"invitee",
	"other_email",
	"other_organization",
] as const;

const tokenSchema = z.string().min(1).max(INVITATION_TOKEN_MAX_LENGTH).meta({
	description:
		"The token of the invitation link, the part after `/invite/`. It goes in the body, never in the address, so it stays out of request logs.",
	example: "pGq3Zs0bS3m2m2u3v2Jq3QY6m5mVYB4m2r1oXk0Kc7E",
});

const invitedProjectSchema = z.object({
	name: z.string().meta({
		description: "The project's name.",
		example: "Residencial Aurora",
	}),
	role: effectiveRoleSchema.meta({
		description: "The role the person gets on this project on accepting.",
	}),
});

const invitedProjectsSchema = z.array(invitedProjectSchema).meta({
	description:
		"The projects accepting puts the person on, by name: the ones still on the invitation and in progress. Empty on an `admin` invitation, which reaches every project, and on a general invitation with no project.",
});

const invitedRoleSchema = defaultRoleSchema.meta({
	description: "The person's default role in the organization on accepting.",
});

const expiresAtSchema = z.iso.datetime().meta({
	description: "When the link stops working, 7 days after it was last sent.",
});

const organizationNameSchema = z.string().meta({
	description: "The name of the organization that sent the invitation.",
	example: "Construtora Horizonte",
});

export const invitationLookupRequestSchema = z.object({ token: tokenSchema });

export const invitationLookupSchema = z.object({
	state: z.enum(invitationLinkStates).meta({
		description:
			"`open`: pending and within its 7 days. `expired`: past its 7 days, an unknown link, or a link a Resend replaced. `used`: accepted. `cancelled`: cancelled by who invited, or declined.",
	}),
	invitedByImage: z
		.string()
		.meta({
			description:
				"A signed URL for the inviter’s profile photo, or null; it expires shortly after the hour.",
		})
		.nullable(),
	invitedBy: z.string().nullable().meta({
		description:
			"The name of who last sent the invitation, the one who signs its e-mail; `null` when the link is unknown.",
		example: "Rafael Souza",
	}),
	invitation: z
		.object({
			id: z.uuid().meta({ description: "The invitation's id." }),
			email: z.string().meta({
				description:
					"The invited e-mail, trimmed and lowercased: the account's e-mail.",
				example: "maria.souza@construtorahorizonte.com.br",
			}),
			organizationName: organizationNameSchema,
			role: invitedRoleSchema,
			projects: invitedProjectsSchema,
			expiresAt: expiresAtSchema,
			hasAccount: z.boolean().meta({
				description:
					"Whether the invited e-mail already has an account: the screen offers sign-in instead of creating one.",
			}),
		})
		.nullable()
		.meta({ description: "Present only when `state` is `open`." }),
	viewer: z.enum(invitationViewers).nullable().meta({
		description:
			"Who opened the link, only when `state` is `open`. `anonymous`: no session. `invitee`: a session with the invited e-mail and no organization. `other_email`: a session with another e-mail. `other_organization`: a session with the invited e-mail that already belongs to an organization.",
	}),
});

export const invitationSignUpSchema = z.object({
	token: tokenSchema,
	name: personNameSchema.meta({
		description: `The person's full name, as it appears on reports: ${PERSON_NAME_MIN_LENGTH} to ${PERSON_NAME_MAX_LENGTH} characters once surrounding spaces are dropped.`,
		example: "Maria Souza",
	}),
	password: z.string().min(1).meta({
		description:
			"The new account's password. Its length, guessability and breach checks are the password policy's, with its own error codes.",
	}),
});

export const myInvitationSchema = z.object({
	id: z.uuid().meta({ description: "The invitation's id." }),
	organizationName: organizationNameSchema,
	invitedByImage: z
		.string()
		.meta({ description: "The inviter’s profile photo address, or null." })
		.nullable(),
	invitedBy: z.string().meta({
		description: "The name of who last sent the invitation.",
		example: "Rafael Souza",
	}),
	role: invitedRoleSchema,
	projects: invitedProjectsSchema,
	expiresAt: expiresAtSchema,
});

export const myInvitationListSchema = z.object({
	invitations: z.array(myInvitationSchema).meta({
		description:
			"The open invitations to the signed-in person's e-mail, newest first. Empty when the person already belongs to an organization.",
	}),
});

export type InvitationLinkState = (typeof invitationLinkStates)[number];
export type InvitationViewer = (typeof invitationViewers)[number];
export type InvitedProject = z.infer<typeof invitedProjectSchema>;
export type InvitationLookupRequest = z.infer<
	typeof invitationLookupRequestSchema
>;
export type InvitationLookup = z.infer<typeof invitationLookupSchema>;
export type InvitationSignUp = z.infer<typeof invitationSignUpSchema>;
export type MyInvitation = z.infer<typeof myInvitationSchema>;
export type MyInvitationList = z.infer<typeof myInvitationListSchema>;
