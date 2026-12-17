import type {
	Invitation,
	ProjectTeam,
	TeamAdmin,
	TeamMember,
} from "@bluprint/shared";
import { matchesSearch } from "@/utils/matchesSearch";

export type TeamPerson = TeamMember | (TeamAdmin & { role: "admin" });

export const ROLE_FILTERS = ["all", "manager", "assistant"] as const;

export type RoleFilter = (typeof ROLE_FILTERS)[number];

export function peopleOf(team: ProjectTeam): TeamPerson[] {
	return [
		...team.members,
		...team.admins.map((admin) => ({ ...admin, role: "admin" as const })),
	];
}

export function countsOf(
	people: readonly TeamPerson[],
): Record<RoleFilter, number> {
	const count = (role: TeamPerson["role"]) =>
		people.filter((person) => person.role === role).length;
	return {
		all: people.length,
		manager: count("manager"),
		assistant: count("assistant"),
	};
}

export function shownPeople(
	people: readonly TeamPerson[],
	search: string,
	filter: RoleFilter,
): TeamPerson[] {
	return people.filter(
		(person) =>
			(filter === "all" || person.role === filter) &&
			matchesSearch(person.name, search),
	);
}

export const roleOnProject = (invitation: Invitation) =>
	invitation.projects[0]?.role ?? invitation.role;

export function shownInvitations(
	invitations: readonly Invitation[],
	search: string,
	filter: RoleFilter,
): Invitation[] {
	return invitations.filter(
		(invitation) =>
			(filter === "all" || roleOnProject(invitation) === filter) &&
			matchesSearch(invitation.email, search),
	);
}
