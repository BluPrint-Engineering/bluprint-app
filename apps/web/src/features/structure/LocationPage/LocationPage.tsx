import type {
	LocationDetail,
	ProjectSummary,
	Structure,
} from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { MapPinOff } from "lucide-react";
import { useRef } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { NotFound } from "@/components/NotFound";
import { BackLink, PageBand, PageMain } from "@/components/PageBand";
import { StateBlock } from "@/components/StateBlock";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { refetchUnlessJustRead } from "@/lib/api";
import { firstLoadState } from "@/lib/firstLoadState";
import { isProjectId, projectQueryOptions } from "../../projects/api";
import { isNotFound } from "../api/errors";
import { locationQueryOptions, structureQueryOptions } from "../api/structure";
import { FacadeSkeleton } from "../locations/Facade";
import { useAdding } from "../locations/useAdding";
import { DisciplineBatchHost } from "./DisciplineBatchHost";
import { LocationContents } from "./LocationContents";
import { LocationHeader } from "./LocationHeader";
import { LocationPageMenu } from "./LocationPageMenu";
import { LocationPanels } from "./LocationPanels";
import { describeLocation } from "./locationBand";
import { locationPlace } from "./locationPlace";
import { isLocationId, type LocationSearch } from "./origin";

function LocationNotFound({ projectId }: { projectId: string }) {
	return (
		<>
			<PageBand>
				<BackLink to="/projects" activeOptions={{ exact: true }}>
					Obras
				</BackLink>
			</PageBand>
			<PageMain>
				<StateBlock
					icon={MapPinOff}
					title="Local não encontrado"
					description="Ele foi excluído ou arquivado, ou você não tem acesso a esta obra."
				>
					<Button asChild size="lg" className="max-md:w-full">
						<Link to="/projects/$projectId" params={{ projectId }}>
							Voltar para a obra
						</Link>
					</Button>
				</StateBlock>
			</PageMain>
		</>
	);
}

function LocationView({
	project,
	location,
	structure,
	search,
}: {
	project: ProjectSummary;
	location: LocationDetail;
	structure: Structure;
	search: LocationSearch;
}) {
	const adding = useAdding();
	const pageMenu = useRef<HTMLButtonElement>(null);
	const navigate = useNavigate();
	const projectId = project.id;
	const canEdit = project.status !== "delivered";
	const band = describeLocation(location, structure, search.from);
	const supportsPlan = location.type !== "tower";

	const place = locationPlace(location, structure);
	const { tower, floor, towerName } = place;
	if (place.missing) return <LocationNotFound projectId={projectId} />;

	const { parent } = band;
	const leaveRemoved = () =>
		navigate(
			parent.kind === "project"
				? { to: "/projects/$projectId", params: { projectId } }
				: {
						to: "/projects/$projectId/locations/$locationId",
						params: { projectId, locationId: parent.id },
					},
		);

	const canUpload = canEdit && supportsPlan;
	const menu = canEdit && (
		<LocationPageMenu
			projectId={projectId}
			location={location}
			tower={tower}
			floor={floor}
			towerName={towerName}
			adding={adding}
			triggerRef={pageMenu}
			afterRemoval={leaveRemoved}
			showUpload={canUpload}
		/>
	);

	return (
		<DisciplineBatchHost
			projectId={projectId}
			structure={structure}
			location={location}
			editable={canEdit}
		>
			<LocationHeader
				project={project}
				band={band}
				tower={tower}
				canEdit={canEdit}
				menu={menu}
				uploadLocationId={canUpload ? location.id : undefined}
			/>
			<LocationPanels
				projectId={projectId}
				location={location}
				search={search}
				canEdit={canEdit}
			>
				<LocationContents
					project={project}
					location={location}
					place={place}
					adding={adding}
					pageMenu={pageMenu}
					canEdit={canEdit}
				/>
			</LocationPanels>
		</DisciplineBatchHost>
	);
}

export function LocationPage({
	projectId,
	locationId,
	search,
}: {
	projectId: string;
	locationId: string;
	search: LocationSearch;
}) {
	const validProject = isProjectId(projectId);
	const validLocation = isLocationId(locationId);
	const project = useQuery({
		...projectQueryOptions(projectId),
		enabled: validProject,
		refetchOnMount: refetchUnlessJustRead,
	});
	const location = useQuery({
		...locationQueryOptions(projectId, locationId),
		enabled: validProject && validLocation,
		refetchOnMount: refetchUnlessJustRead,
	});
	const structure = useQuery({
		...structureQueryOptions(projectId),
		enabled: validProject,
		refetchOnMount: refetchUnlessJustRead,
	});

	if (!validProject) return <NotFound variant="project" />;
	if (
		!validLocation ||
		[project, location, structure].some((query) => isNotFound(query.error))
	) {
		return <LocationNotFound projectId={projectId} />;
	}

	if (project.data && location.data && structure.data) {
		return (
			<LocationView
				key={location.data.id}
				project={project.data}
				location={location.data}
				structure={structure.data}
				search={search}
			/>
		);
	}

	const waiting = [project, location, structure].filter((query) => !query.data);
	const failed = waiting.find((query) => firstLoadState(query) === "failed");
	const offline = waiting.some((query) => firstLoadState(query) === "offline");

	return (
		<>
			<PageBand>
				<BackLink to="/projects" activeOptions={{ exact: true }}>
					Obras
				</BackLink>
				{!failed && !offline && (
					<div
						role="status"
						aria-label="Carregando local"
						aria-busy="true"
						className="grid gap-(--space-3) py-1"
					>
						<Skeleton className="h-7 w-[60%] md:h-9 md:w-80" />
						<Skeleton className="h-5 w-45" />
					</div>
				)}
			</PageBand>
			<PageMain>
				{failed || offline ? (
					<LoadFailure
						state={failed ? "failed" : "offline"}
						title="Não foi possível carregar o local"
						onRetry={() => {
							for (const query of waiting) void query.refetch();
						}}
					/>
				) : (
					<FacadeSkeleton />
				)}
			</PageMain>
		</>
	);
}
