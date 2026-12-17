import {
	defaultRoleSchema,
	type EffectiveRole,
	effectiveRoleSchema,
	type InvitationResult,
	invitationEmailSchema,
	MAX_TEAM_ADDITION_PEOPLE,
	PERSON_IS_ADMIN,
	PERSON_NOT_FOUND,
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	type ProjectTeam,
	projectTeamSchema,
	TEAM_MEMBER_NOT_FOUND,
	type TeamMember,
	teamAdditionPeopleSchema,
	teamAdditionProjectsSchema,
	teamAdditionResultsSchema,
} from "@bluprint/shared";
import {
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { z } from "zod";
import {
	createInvitations,
	projectInvitationsQueryOptions,
} from "@/features/invitations";
import { ApiError, apiFetch } from "@/lib/api";
import { removeFromTeam, setTeamRole } from "../people/api";
import { isProjectNotFound } from "../projects/api";

const ADDITIONS = "/organization/team-additions";

const FORBIDDEN = "FORBIDDEN";
const TEAM_CHANGED_CODES: readonly string[] = [
	PERSON_NOT_FOUND,
	TEAM_MEMBER_NOT_FOUND,
	PERSON_IS_ADMIN,
];

export function teamQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["team", projectId],
		queryFn: () => apiFetch(`/projects/${projectId}/team`, projectTeamSchema),
		retry: (failures, error) => !isProjectNotFound(error) && failures < 3,
	});
}

export function isTeamForbidden(error: unknown) {
	return error instanceof ApiError && error.problem?.code === FORBIDDEN;
}

export function isTeamChanged(error: unknown) {
	return (
		error instanceof ApiError &&
		TEAM_CHANGED_CODES.includes(error.problem?.code ?? "")
	);
}

const byGroupThenName = (a: TeamMember, b: TeamMember) =>
	Number(b.role === "manager") - Number(a.role === "manager") ||
	a.name.localeCompare(b.name, "pt-BR");

function withMember(team: ProjectTeam, member: TeamMember): ProjectTeam {
	const others = team.members.filter(({ userId }) => userId !== member.userId);
	return { ...team, members: [...others, member].sort(byGroupThenName) };
}

function withoutMember(team: ProjectTeam, userId: string): ProjectTeam {
	return {
		...team,
		members: team.members.filter((member) => member.userId !== userId),
	};
}

function useTeamMutation<Variables>(
	projectId: string,
	send: (variables: Variables) => Promise<unknown>,
	apply: (team: ProjectTeam, variables: Variables) => ProjectTeam,
) {
	const queryClient = useQueryClient();
	const { queryKey } = teamQueryOptions(projectId);
	const mutationKey = ["team", projectId];
	return useMutation({
		mutationKey,
		mutationFn: send,
		onMutate: async (variables) => {
			await queryClient.cancelQueries({ queryKey });
			const before = queryClient.getQueryData(queryKey);
			if (before) queryClient.setQueryData(queryKey, apply(before, variables));
			return { before };
		},
		onError: (_error, _variables, context) => {
			if (context?.before) queryClient.setQueryData(queryKey, context.before);
		},
		onSettled: () => {
			// a read while another change is in flight would put its row back on screen until that change lands
			if (queryClient.isMutating({ mutationKey }) > 1) return;
			// not awaited: mutateAsync waits for onSettled, so the toast would wait for this read and its retries
			void queryClient.invalidateQueries({ queryKey });
		},
	});
}

export function useSetTeamRoleMutation(projectId: string) {
	return useTeamMutation(
		projectId,
		({ userId, role }: { userId: string; name: string; role: EffectiveRole }) =>
			setTeamRole(projectId, userId, role),
		(team, member) => withMember(team, member),
	);
}

export function useRemoveFromTeamMutation(projectId: string) {
	return useTeamMutation(
		projectId,
		({ userId }: TeamMember) => removeFromTeam(projectId, userId),
		(team, { userId }) => withoutMember(team, userId),
	);
}

export function teamAdditionPeopleQueryOptions(search: string) {
	return queryOptions({
		queryKey: ["team-additions", "people", search],
		queryFn: () =>
			apiFetch(
				`${ADDITIONS}/people?${new URLSearchParams({ q: search })}`,
				teamAdditionPeopleSchema,
			),
	});
}

export const teamAdditionProjectsQueryOptions = queryOptions({
	queryKey: ["team-additions", "projects"],
	queryFn: () => apiFetch(`${ADDITIONS}/projects`, teamAdditionProjectsSchema),
});

const addPeopleEntrySchema = z.enum([
	"team",
	"people-list",
	"people-empty",
	"person",
]);

export type AddPeopleEntry = z.infer<typeof addPeopleEntrySchema>;

export const teamAdditionDraftSchema = z
	.object({
		entry: addPeopleEntrySchema.default("team"),
		people: z.array(
			z.object({
				userId: z.string(),
				name: z.string(),
				role: effectiveRoleSchema,
			}),
		),
		invitations: z
			.array(
				z.object({ email: invitationEmailSchema, role: defaultRoleSchema }),
			)
			.default([]),
		projects: z.array(z.object({ id: z.string(), name: z.string() })),
	})
	.refine(
		({ people, invitations }) =>
			people.length + invitations.length <= MAX_TEAM_ADDITION_PEOPLE,
	);

export type TeamAdditionDraft = z.infer<typeof teamAdditionDraftSchema>;
export type ChosenPerson = TeamAdditionDraft["people"][number];
export type ChosenInvitation = TeamAdditionDraft["invitations"][number];
export type MarkedProject = TeamAdditionDraft["projects"][number];

export class InvitationsFailed extends Error {
	constructor(
		readonly reason: unknown,
		readonly added: number,
	) {
		super("The people were added but the invitations were not sent");
	}
}

export interface AddPeopleOutcome {
	added: number;
	invitations: InvitationResult[];
}

const REFUSALS = {
	[PROJECT_DELIVERED]: "project-delivered",
	[PROJECT_NOT_FOUND]: "project-gone",
	[PERSON_NOT_FOUND]: "person-gone",
	[PERSON_IS_ADMIN]: "person-admin",
	[FORBIDDEN]: "forbidden",
} as const;

export type TeamAdditionRefusal = (typeof REFUSALS)[keyof typeof REFUSALS];

function isRefusalCode(code: string): code is keyof typeof REFUSALS {
	return Object.hasOwn(REFUSALS, code);
}

export function teamAdditionRefusalOf(
	error: unknown,
): TeamAdditionRefusal | undefined {
	const reason = error instanceof InvitationsFailed ? error.reason : error;
	if (!(reason instanceof ApiError)) return undefined;
	const code = reason.problem?.code ?? "";
	return isRefusalCode(code) ? REFUSALS[code] : undefined;
}

const REREADS_PROJECTS: readonly TeamAdditionRefusal[] = [
	"project-delivered",
	"project-gone",
	"forbidden",
];

async function sendBatch({
	people,
	invitations,
	projects,
}: TeamAdditionDraft): Promise<AddPeopleOutcome> {
	const projectIds = projects.map(({ id }) => id);
	if (people.length > 0) {
		await apiFetch(ADDITIONS, teamAdditionResultsSchema, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				people: people.map(({ userId, role }) => ({ userId, role })),
				projectIds,
			}),
		});
	}
	if (invitations.length === 0)
		return { added: people.length, invitations: [] };
	try {
		const { results } = await createInvitations({
			invitations: invitations.map(({ email, role }) => ({ email, role })),
			projectIds,
		});
		return { added: people.length, invitations: results };
	} catch (error) {
		if (error instanceof ApiError && error.status === 401) throw error;
		throw new InvitationsFailed(error, people.length);
	}
}

export function useAddPeopleMutation() {
	const queryClient = useQueryClient();

	function reread(projects: readonly MarkedProject[]) {
		for (const { id } of projects) {
			void queryClient.invalidateQueries({
				queryKey: teamQueryOptions(id).queryKey,
			});
			void queryClient.invalidateQueries({
				queryKey: projectInvitationsQueryOptions(id).queryKey,
			});
		}
	}

	return useMutation({
		meta: { sessionDraft: "add-people" },
		mutationFn: sendBatch,
		onSuccess: (_outcome, { projects }) => reread(projects),
		onError: (error, { projects }) => {
			if (error instanceof InvitationsFailed) reread(projects);
			const refusal = teamAdditionRefusalOf(error);
			if (refusal && REREADS_PROJECTS.includes(refusal)) {
				void queryClient.invalidateQueries({
					queryKey: teamAdditionProjectsQueryOptions.queryKey,
				});
			}
		},
	});
}
