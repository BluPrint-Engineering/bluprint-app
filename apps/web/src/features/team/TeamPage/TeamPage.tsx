import type { ProjectSummary, ProjectTeam } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { NotFound } from "@/components/NotFound";
import { Skeleton } from "@/components/ui/skeleton";
import { isProjectId, isProjectNotFound } from "@/features/projects/api";
import { ProjectScreen } from "@/features/projects/components/ProjectScreen";
import { firstLoadState } from "@/lib/firstLoadState";
import { teamQueryOptions } from "../api";
import { TeamFilters } from "./TeamFilters";
import { TeamList } from "./TeamList";
import { countsOf, peopleOf, type RoleFilter, shownPeople } from "./teamPeople";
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

	if (isProjectNotFound(team.error)) return <NotFound variant="project" />;

	// read here, not in the render prop: a query result re-renders only for the fields its own render touched
	const { data } = team;
	const state = firstLoadState(team);

	return (
		<ProjectScreen
			projectId={projectId}
			section="team"
			loading={<TeamSkeleton />}
		>
			{(project) => {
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
			}}
		</ProjectScreen>
	);
}
