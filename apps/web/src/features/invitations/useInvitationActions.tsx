import type { Invitation } from "@bluprint/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import {
	invitationFailureOf,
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
	const queryClient = useQueryClient();
	const { queryKey } = projectInvitationsQueryOptions(projectId);
	const resend = useResendInvitationMutation(projectId);
	const cancel = useCancelInvitationMutation(projectId);
	const undo = useUndoCancelInvitationMutation(projectId);

	function change(id: string, apply: (row: Invitation) => Invitation | null) {
		queryClient.setQueryData(queryKey, (data) =>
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
				.getQueryData(queryKey)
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
