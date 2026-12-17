import {
	type EffectiveRole,
	PERSON_IS_ADMIN,
	PERSON_NOT_FOUND,
	type ProjectTeam,
	projectTeamSchema,
	TEAM_MEMBER_NOT_FOUND,
	type TeamMember,
	teamMemberSchema,
} from "@bluprint/shared";
import {
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { ApiError, apiFetch, apiSend } from "@/lib/api";
import { isProjectNotFound } from "../projects/api";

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

function memberPath(projectId: string, userId: string) {
	return `/projects/${projectId}/team/${encodeURIComponent(userId)}`;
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
			apiFetch(memberPath(projectId, userId), teamMemberSchema, {
				method: "PUT",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ role }),
			}),
		(team, member) => withMember(team, member),
	);
}

export function useRemoveFromTeamMutation(projectId: string) {
	return useTeamMutation(
		projectId,
		({ userId }: TeamMember) =>
			apiSend(memberPath(projectId, userId), { method: "DELETE" }),
		(team, { userId }) => withoutMember(team, userId),
	);
}
