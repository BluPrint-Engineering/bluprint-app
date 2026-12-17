import type { MyInvitation } from "@bluprint/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { organizationQueryOptions } from "../../account/api";
import {
	type InvitationReply,
	type InvitationReplyFailure,
	invitationReplyFailure,
	pendingInvitationsQueryKey,
	useReplyToInvitation,
} from "../pendingInvitationsApi";

export function useInvitationReplies() {
	const reply = useReplyToInvitation();
	const queryClient = useQueryClient();
	const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
	const [busyId, setBusyId] = useState<string | null>(null);
	const [failedId, setFailedId] = useState<string | null>(null);

	async function settle(
		invitation: MyInvitation,
		kind: InvitationReply,
		failure: InvitationReplyFailure | null,
	) {
		if (failure === "failed") {
			setFailedId(invitation.id);
			return;
		}
		if (failure === "joined" || (kind === "accept" && failure === null)) {
			if (failure === null) {
				toast.success(`Você entrou na ${invitation.organizationName}`);
			}
			await reloadOrganization(queryClient);
			return;
		}
		setGone((current) => new Set(current).add(invitation.id));
		if (failure === "stale") toast("Este convite não vale mais.");
		await queryClient.invalidateQueries({
			queryKey: pendingInvitationsQueryKey,
		});
	}

	async function respond(invitation: MyInvitation, kind: InvitationReply) {
		setBusyId(invitation.id);
		setFailedId(null);
		try {
			await reply.mutateAsync({ id: invitation.id, reply: kind });
			await settle(invitation, kind, null);
		} catch (error) {
			await settle(invitation, kind, invitationReplyFailure(error));
		} finally {
			setBusyId(null);
		}
	}

	return {
		gone,
		busy: busyId !== null,
		failedId,
		accept: (invitation: MyInvitation) => void respond(invitation, "accept"),
		decline: (invitation: MyInvitation) => void respond(invitation, "decline"),
	};
}

async function reloadOrganization(
	queryClient: ReturnType<typeof useQueryClient>,
) {
	await queryClient.invalidateQueries({
		queryKey: organizationQueryOptions.queryKey,
	});
	await queryClient.invalidateQueries({ queryKey: ["projects"] });
}
