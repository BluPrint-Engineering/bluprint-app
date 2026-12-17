import type { Invitation, InvitationList } from "@bluprint/shared";
import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import {
	invitationFailureOf,
	organizationInvitationsQueryOptions,
	projectInvitationsQueryOptions,
	useCancelInvitationMutation,
	useResendInvitationMutation,
	useUndoCancelInvitationMutation,
} from "./api";
import {
	CANCEL_FAILED,
	CANCELLED,
	RESEND_FAILED,
	resentText,
	UNDO,
	UNDO_FAILED,
} from "./invitationText";
import type { InvitationActions } from "./row/InvitationRow";

export function useInvitationActions(projectId: string) {
	return useInvitationListActions(
		projectInvitationsQueryOptions(projectId).queryKey,
	);
}

export function useOrganizationInvitationActions() {
	return useInvitationListActions(organizationInvitationsQueryOptions.queryKey);
}

function useInvitationListActions(queryKey: QueryKey) {
	const queryClient = useQueryClient();
	const resend = useResendInvitationMutation(queryKey);
	const cancel = useCancelInvitationMutation(queryKey);
	const undo = useUndoCancelInvitationMutation(queryKey);

	function change(id: string, apply: (row: Invitation) => Invitation | null) {
		queryClient.setQueryData<InvitationList>(queryKey, (data) =>
			data
				? {
						invitations: data.invitations.flatMap((row) => {
							const next = row.id === id ? apply(row) : row;
							return next ? [next] : [];
						}),
					}
				: data,
		);
	}

	async function resendInvitation(invitation: Invitation) {
		try {
			const { expiresAt, sent } = await resend.mutateAsync({ invitation });
			change(invitation.id, (row) => ({ ...row, expiresAt, sent }));
			toast.success(resentText(expiresAt));
		} catch (error) {
			const failure = invitationFailureOf(error);
			if (failure === "gone") change(invitation.id, () => null);
			if (failure === "not-sent") {
				change(invitation.id, (row) => ({ ...row, sent: false }));
			}
			toast.error(RESEND_FAILED[failure]);
		}
	}

	async function undoCancel(invitation: Invitation, index: number) {
		try {
			await undo.mutateAsync({ invitation, index });
		} catch (error) {
			toast.error(UNDO_FAILED[invitationFailureOf(error)]);
		}
	}

	async function cancelInvitation(invitation: Invitation) {
		const index =
			queryClient
				.getQueryData<InvitationList>(queryKey)
				?.invitations.findIndex(({ id }) => id === invitation.id) ?? 0;
		try {
			await cancel.mutateAsync({ invitation });
			toast.success(CANCELLED, {
				action: {
					label: (
						<>
							<Undo2 className="size-4" aria-hidden="true" />
							{UNDO}
						</>
					),
					onClick: () => void undoCancel(invitation, Math.max(index, 0)),
				},
			});
		} catch (error) {
			const failure = invitationFailureOf(error);
			if (failure === "gone") change(invitation.id, () => null);
			toast.error(CANCEL_FAILED[failure]);
		}
	}

	return function actionsOf(
		invitation: Invitation,
	): InvitationActions | undefined {
		if (!invitation.canManage) return undefined;
		return {
			onResend: () => void resendInvitation(invitation),
			onCancel: () => void cancelInvitation(invitation),
		};
	};
}
