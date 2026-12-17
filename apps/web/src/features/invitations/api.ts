import {
	type CreateInvitations,
	createInvitationsResultSchema,
	EMAIL_NOT_SENT,
	INVITATION_ALREADY_PENDING,
	INVITATION_NOT_CANCELLED,
	INVITATION_NOT_FOUND,
	INVITATION_NOT_PENDING,
	INVITATION_RESEND_TOO_SOON,
	type Invitation,
	type InvitationList,
	invitationListSchema,
	invitationSchema,
} from "@bluprint/shared";
import {
	type QueryKey,
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api";

const FAILURES = {
	[INVITATION_RESEND_TOO_SOON]: "too-soon",
	[EMAIL_NOT_SENT]: "not-sent",
	[INVITATION_NOT_PENDING]: "gone",
	[INVITATION_NOT_FOUND]: "gone",
	[INVITATION_ALREADY_PENDING]: "already-pending",
	[INVITATION_NOT_CANCELLED]: "not-cancelled",
	FORBIDDEN: "forbidden",
} as const;

export type InvitationFailure =
	| (typeof FAILURES)[keyof typeof FAILURES]
	| "failed";

function isFailureCode(code: string): code is keyof typeof FAILURES {
	return Object.hasOwn(FAILURES, code);
}

export function invitationFailureOf(error: unknown): InvitationFailure {
	const code = error instanceof ApiError ? (error.problem?.code ?? "") : "";
	return isFailureCode(code) ? FAILURES[code] : "failed";
}

export function projectInvitationsQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["invitations", "project", projectId],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/invitations`, invitationListSchema),
	});
}

export const organizationInvitationsQueryOptions = queryOptions({
	queryKey: ["invitations", "organization"],
	queryFn: () => apiFetch("/organization/invitations", invitationListSchema),
});

export function createInvitations(body: CreateInvitations) {
	return apiFetch("/invitations", createInvitationsResultSchema, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

const send = (action: "resend" | "cancel" | "undo-cancel", id: string) =>
	apiFetch(`/invitations/${id}/${action}`, invitationSchema, {
		method: "POST",
	});

function useInvitationListMutation<
	Variables extends { invitation: Invitation },
>(
	queryKey: QueryKey,
	action: "resend" | "cancel" | "undo-cancel",
	apply?: (list: Invitation[], variables: Variables) => Invitation[],
) {
	const queryClient = useQueryClient();
	const mutationKey = queryKey;
	return useMutation({
		mutationKey,
		mutationFn: ({ invitation }: Variables) => send(action, invitation.id),
		onMutate: async (variables) => {
			await queryClient.cancelQueries({ queryKey });
			const before = queryClient.getQueryData<InvitationList>(queryKey);
			if (before && apply) {
				queryClient.setQueryData(queryKey, {
					invitations: apply(before.invitations, variables),
				});
			}
			return { before };
		},
		onError: (_error, _variables, context) => {
			if (context?.before) queryClient.setQueryData(queryKey, context.before);
		},
		onSettled: () => {
			// a read while another change is in flight would put a cancelled row back on screen until that change lands
			if (queryClient.isMutating({ mutationKey }) > 1) return;
			void queryClient.invalidateQueries({ queryKey });
		},
	});
}

export function useResendInvitationMutation(queryKey: QueryKey) {
	return useInvitationListMutation<{ invitation: Invitation }>(
		queryKey,
		"resend",
	);
}

export function useCancelInvitationMutation(queryKey: QueryKey) {
	return useInvitationListMutation<{ invitation: Invitation }>(
		queryKey,
		"cancel",
		(list, { invitation }) => list.filter(({ id }) => id !== invitation.id),
	);
}

export function useUndoCancelInvitationMutation(queryKey: QueryKey) {
	return useInvitationListMutation<{ invitation: Invitation; index: number }>(
		queryKey,
		"undo-cancel",
		(list, { invitation, index }) => {
			const others = list.filter(({ id }) => id !== invitation.id);
			return [...others.slice(0, index), invitation, ...others.slice(index)];
		},
	);
}
