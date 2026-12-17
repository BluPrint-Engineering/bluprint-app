import { z } from "zod";
import { defaultRoleSchema } from "../roles.js";
import { invitationEmailSchema } from "./invitation-email.js";

export const MAX_INVITATIONS_PER_REQUEST = 30;

export const invitationOutcomes = [
	"invited",
	"merged",
	"already_member",
] as const;

function repeated<T>(values: readonly T[]): number[] {
	const seen = new Set<T>();
	return values.flatMap((value, index) => {
		if (seen.has(value)) return [index];
		seen.add(value);
		return [];
	});
}

export const createInvitationsSchema = z.object({
	invitations: z
		.array(
			z.object({
				email: invitationEmailSchema,
				role: defaultRoleSchema.meta({
					description:
						"The role the person is invited with: their default role, and their role on every project of `projectIds`. An `admin` invitation holds no project, since an admin reaches every project.",
					example: "assistant",
				}),
			}),
		)
		.min(1)
		.max(MAX_INVITATIONS_PER_REQUEST)
		.superRefine((items, ctx) => {
			for (const index of repeated(items.map(({ email }) => email))) {
				ctx.addIssue({
					code: "custom",
					path: [index, "email"],
					message: "The e-mail appears more than once in the request.",
				});
			}
		})
		.meta({
			description: `One entry per person, from 1 to ${MAX_INVITATIONS_PER_REQUEST}, each e-mail once.`,
		}),
	projectIds: z
		.array(z.uuid())
		.superRefine((ids, ctx) => {
			for (const index of repeated(ids)) {
				ctx.addIssue({
					code: "custom",
					path: [index],
					message: "The project appears more than once in the request.",
				});
			}
		})
		.meta({
			description:
				"The projects every invitation of the request puts the person on, each project once. Empty sends a general invitation, which only the admin may send.",
		}),
});

export const invitationResultSchema = z.object({
	email: z.string().meta({
		description: "The e-mail as it was stored: trimmed and lowercased.",
		example: "maria.souza@construtorahorizonte.com.br",
	}),
	outcome: z.enum(invitationOutcomes).meta({
		description:
			"`invited`: a new invitation. `merged`: the e-mail already had a pending invitation in the organization, which now also holds what this request asked for, with a new link. `already_member`: the person is already in the organization, so nothing was created or sent.",
	}),
	invitationId: z.uuid().nullable().meta({
		description: "The invitation's id; `null` on `already_member`.",
	}),
	sent: z.boolean().meta({
		description:
			"Whether the e-mail this request sent went out. `false` when the mail provider refused or did not answer: the invitation stays saved and shows as not sent. Always `false` on `already_member`.",
	}),
});

export const createInvitationsResultSchema = z.object({
	results: z.array(invitationResultSchema).meta({
		description: "One result per entry of `invitations`, in the same order.",
	}),
});

export type CreateInvitations = z.infer<typeof createInvitationsSchema>;
export type InvitationOutcome = (typeof invitationOutcomes)[number];
export type InvitationResult = z.infer<typeof invitationResultSchema>;
export type CreateInvitationsResult = z.infer<
	typeof createInvitationsResultSchema
>;
