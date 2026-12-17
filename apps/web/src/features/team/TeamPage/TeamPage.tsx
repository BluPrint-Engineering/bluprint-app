import type { ProjectSummary, ProjectTeam } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { NotFound } from "@/components/NotFound";
import { Skeleton } from "@/components/ui/skeleton";
import {
	projectInvitationsQueryOptions,
	useInvitationActions,
} from "@/features/invitations";
import { isProjectId, isProjectNotFound } from "@/features/projects/api";
import { ProjectScreen } from "@/features/projects/components/ProjectScreen";
import { firstLoadState } from "@/lib/firstLoadState";
import { useIsDesktop } from "@/lib/useIsDesktop";
import {
	AddPeopleBar,
	AddPeopleButton,
	canAddPeople,
	useAddPeople,
} from "../AddPeople/AddPeopleAction";
import { AddPeopleDialog } from "../AddPeople/AddPeopleDialog";
import { teamQueryOptions } from "../api";
import { TeamFilters } from "./TeamFilters";
import { TeamInvitations } from "./TeamInvitations";
import { TeamList } from "./TeamList";
import {
	countsOf,
	peopleOf,
	type RoleFilter,
	shownInvitations,
	shownPeople,
} from "./teamPeople";
import { LOAD_FAILED, NO_NAME_MATCH, NO_ROLE_MATCH } from "./teamText";
import { useTeamActions } from "./useTeamActions";

function TeamView({
	project,
	team,
	viewerId,
}: {
	project: ProjectSummary;
	team: ProjectTeam;
	viewerId: string;
}) {
	const [search, setSearch] = useState("");
	const [filter, setFilter] = useState<RoleFilter>("all");
	const actionsOf = useTeamActions(project);
	const invitationActionsOf = useInvitationActions(project.id);
	const invitations = useQuery({
		...projectInvitationsQueryOptions(project.id),
		enabled: project.role !== "assistant",
	});
	const people = peopleOf(team);
	const nameMatchesNobody =
		search.trim() !== "" && shownPeople(people, search, "all").length === 0;

	return (
		<div className="grid gap-(--space-5) md:gap-(--space-6)">
			<TeamFilters
				search={search}
				onSearch={setSearch}
				filter={filter}
				onFilter={setFilter}
				counts={countsOf(people)}
			/>
			<TeamInvitations
				invitations={shownInvitations(
					invitations.data?.invitations ?? [],
					search,
					filter,
				)}
				actionsOf={invitationActionsOf}
			/>
			<TeamList
				people={shownPeople(people, search, filter)}
				emptyText={nameMatchesNobody ? NO_NAME_MATCH : NO_ROLE_MATCH}
				viewerId={viewerId}
				actionsOf={actionsOf}
			/>
		</div>
	);
}

function TeamSkeleton() {
	return (
		<div
			role="status"
			aria-label="Carregando equipe"
			className="grid gap-(--space-5)"
		>
			<Skeleton aria-hidden className="h-11 w-full md:w-90" />
			<Skeleton aria-hidden className="h-7 w-28" />
			<Skeleton aria-hidden className="h-64 w-full rounded-xl" />
		</div>
	);
}

export function TeamPage({
	projectId,
	viewerId,
}: {
	projectId: string;
	viewerId: string;
}) {
	const team = useQuery({
		...teamQueryOptions(projectId),
		enabled: isProjectId(projectId),
	});
	const addPeople = useAddPeople();
	const desktop = useIsDesktop();

	if (isProjectNotFound(team.error)) return <NotFound variant="project" />;

	// read here, not in the render prop: a query result re-renders only for the fields its own render touched
	const { data } = team;
	const state = firstLoadState(team);

	function body(project: ProjectSummary) {
		if (data) {
			return <TeamView project={project} team={data} viewerId={viewerId} />;
		}
		return state === "loading" ? (
			<TeamSkeleton />
		) : (
			<LoadFailure
				state={state}
				title={LOAD_FAILED}
				onRetry={() => team.refetch()}
			/>
		);
	}

	return (
		<ProjectScreen
			projectId={projectId}
			section="team"
			loading={<TeamSkeleton />}
			desktopAction={(project) =>
				canAddPeople(project) && (
					<AddPeopleButton
						ref={addPeople.opener}
						size="default"
						onClick={addPeople.show}
					/>
				)
			}
		>
			{(project) =>
				canAddPeople(project) ? (
					<div className="max-md:pb-(--bottom-bar-height)">
						{body(project)}
						{!desktop && (
							<AddPeopleBar
								opener={addPeople.opener}
								onClick={addPeople.show}
							/>
						)}
						{addPeople.open && (
							<AddPeopleDialog
								source={{ kind: "team", project }}
								viewerId={viewerId}
								restored={addPeople.restored}
								onClose={addPeople.hide}
								returnFocus={() => addPeople.opener.current}
							/>
						)}
					</div>
				) : (
					body(project)
				)
			}
		</ProjectScreen>
	);
}
