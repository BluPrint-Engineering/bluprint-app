import type { Invitation } from "@bluprint/shared";
import { useId } from "react";
import {
	ALL_PROJECTS,
	INVITATIONS,
	InvitationRow,
	invitationCountText,
	ROLE_NAMES,
	useOrganizationInvitationActions,
} from "@/features/invitations";
import { LIST_CARD } from "../components/listCard";
import { SectionHeading } from "../components/SectionHeading";

function invitationProjects({ role, projects }: Invitation) {
	if (role === "admin") return ALL_PROJECTS;
	return projects.length === 0
		? "sem obra"
		: projects.map(({ name }) => name).join(", ");
}

export function PeopleInvitations({
	invitations,
}: {
	invitations: readonly Invitation[];
}) {
	const headingId = useId();
	const actionsOf = useOrganizationInvitationActions();
	if (invitations.length === 0) return null;
	return (
		<section aria-labelledby={headingId} className="grid gap-(--space-3)">
			<SectionHeading
				id={headingId}
				title={INVITATIONS}
				count={{
					value: invitations.length,
					label: invitationCountText(invitations.length),
				}}
			/>
			<ul className={LIST_CARD}>
				{invitations.map((invitation) => (
					<InvitationRow
						key={invitation.id}
						invitation={invitation}
						detail={ROLE_NAMES[invitation.role]}
						projects={invitationProjects(invitation)}
						actions={actionsOf(invitation)}
					/>
				))}
			</ul>
		</section>
	);
}
