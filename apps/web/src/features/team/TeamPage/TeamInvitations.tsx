import type { Invitation } from "@bluprint/shared";
import { useId } from "react";
import {
	INVITATIONS,
	type InvitationActions,
	InvitationRow,
	invitationCountText,
	ROLE_NAMES,
} from "@/features/invitations";
import { roleOnProject } from "./teamPeople";

export function TeamInvitations({
	invitations,
	actionsOf,
}: {
	invitations: readonly Invitation[];
	actionsOf: (invitation: Invitation) => InvitationActions | undefined;
}) {
	const headingId = useId();
	if (invitations.length === 0) return null;
	return (
		<section aria-labelledby={headingId} className="grid gap-(--space-3)">
			<span className="flex items-baseline gap-(--space-2)">
				<h2 id={headingId} className="text-lg font-semibold tracking-tight">
					{INVITATIONS}
				</h2>
				<span className="text-base text-muted-foreground tabular-nums">
					<span aria-hidden="true">{invitations.length}</span>
					<span className="sr-only">
						{invitationCountText(invitations.length)}
					</span>
				</span>
			</span>
			<ul className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)">
				{invitations.map((invitation) => (
					<InvitationRow
						key={invitation.id}
						invitation={invitation}
						detail={ROLE_NAMES[roleOnProject(invitation)]}
						actions={actionsOf(invitation)}
					/>
				))}
			</ul>
		</section>
	);
}
