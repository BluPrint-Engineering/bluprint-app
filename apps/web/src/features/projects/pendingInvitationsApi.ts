import {
	ALREADY_IN_ORGANIZATION,
	INVITATION_NOT_FOUND,
	INVITATION_NOT_OPEN,
	myInvitationListSchema,
} from "@bluprint/shared";
import { queryOptions, useMutation } from "@tanstack/react-query";
import { ApiError, apiFetch, apiSend } from "@/lib/api";

export const pendingInvitationsQueryKey = ["me", "invitations"] as const;

export function pendingInvitationsQueryOptions() {
	return queryOptions({
		queryKey: pendingInvitationsQueryKey,
		queryFn: () => apiFetch("/me/invitations", myInvitationListSchema),
	});
}

export type InvitationReply = "accept" | "decline";

export type InvitationReplyFailure = "stale" | "joined" | "failed";

export function invitationReplyFailure(error: unknown): InvitationReplyFailure {
	if (!(error instanceof ApiError)) return "failed";
	const code = error.problem?.code;
	if (code === INVITATION_NOT_OPEN || code === INVITATION_NOT_FOUND) {
		return "stale";
	}
	if (code === ALREADY_IN_ORGANIZATION) return "joined";
	return "failed";
}

export function useReplyToInvitation() {
	return useMutation({
		networkMode: "always",
		mutationFn: ({ id, reply }: { id: string; reply: InvitationReply }) =>
			apiSend(`/invitations/${id}/${reply}`, { method: "POST" }),
	});
}
