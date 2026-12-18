import { z } from "zod";
import { effectiveRoles } from "../roles.js";

const userIdSchema = z.string().meta({
	description: "The person's user id: Better Auth's text id, not a UUID.",
});

const personNameSchema = z.string().meta({
	description: "The person's name.",
	example: "Carla Mendes",
});

const personImageSchema = z
	.string()
	.meta({ description: "The person’s profile photo address, or null." })
	.nullable();

const teamRoleSchema = z.enum(effectiveRoles).meta({
	description: "The person's effective role on this project.",
});

export const teamMemberSchema = z.object({
	userId: userIdSchema,
	name: personNameSchema,
	image: personImageSchema,
	role: teamRoleSchema,
});

export const teamAdminSchema = z.object({
	userId: userIdSchema,
	name: personNameSchema,
	image: personImageSchema,
});

export const projectTeamSchema = z.object({
	members: z.array(teamMemberSchema).meta({
		description:
			"Everyone with a membership on the project: managers first, then assistants, each group by name.",
	}),
	admins: z.array(teamAdminSchema).meta({
		description:
			"Every admin of the project's organization, by name. An admin reaches every project through the organization and holds no project membership.",
	}),
});

export const setTeamRoleSchema = z.object({
	role: teamRoleSchema,
});

export const teamMemberParamsSchema = z.object({
	id: z.uuid().meta({ description: "The project's id." }),
	userId: userIdSchema,
});

export type TeamMember = z.infer<typeof teamMemberSchema>;
export type TeamAdmin = z.infer<typeof teamAdminSchema>;
export type ProjectTeam = z.infer<typeof projectTeamSchema>;
export type SetTeamRole = z.infer<typeof setTeamRoleSchema>;
