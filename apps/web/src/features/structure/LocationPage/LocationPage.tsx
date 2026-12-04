import {
	type LocationDetail,
	locationParamsSchema,
	type ProjectSummary,
	type Structure,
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
import { firstLoadState } from "@/lib/firstLoadState";
import { isProjectId, projectQueryOptions } from "../../projects/api";
import { isNotFound } from "../api/errors";
import { locationQueryOptions, structureQueryOptions } from "../api/structure";
import { FacadeSkeleton } from "../components/Facade";
import { useAdding } from "../components/useAdding";
import { CommonAreaBody } from "./CommonAreaBody";
import { DisciplineBatchHost } from "./DisciplineBatchHost";
import { FloorBody } from "./FloorBody";
import { LocationHeader } from "./LocationHeader";
import { LocationPageMenu } from "./LocationPageMenu";
import { describeLocation } from "./locationBand";
import { locationPlace } from "./locationPlace";
import { TowerBody } from "./TowerBody";
import { UnitBody } from "./UnitBody";

function isLocationId(id: string) {
	return locationParamsSchema.shape.locationId.safeParse(id).success;
}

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
	from,
}: {
	project: ProjectSummary;
	location: LocationDetail;
	structure: Structure;
	from?: string | undefined;
}) {
	const adding = useAdding();
	const pageMenu = useRef<HTMLButtonElement>(null);
	const navigate = useNavigate();
	const projectId = project.id;
	const canEdit = project.status !== "delivered";
	const band = describeLocation(location, structure, from);

	const { tower, floorTower, floor, missing, towerName } = locationPlace(
		location,
		structure,
	);
	if (missing) return <LocationNotFound projectId={projectId} />;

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
			/>
			<PageMain>
				{tower && (
					<TowerBody
						project={project}
						location={location}
						tower={tower}
						towerName={towerName}
						adding={adding}
						menuButton={pageMenu}
						canEdit={canEdit}
					/>
				)}
				{floor && floorTower && (
					<FloorBody
						project={project}
						location={location}
						tower={floorTower}
						floor={floor}
						towerName={towerName}
						adding={adding}
						canEdit={canEdit}
					/>
				)}
				{location.type === "unit" && (
					<UnitBody projectId={projectId} unit={location} editable={canEdit} />
				)}
				{location.type === "common_area" && (
					<CommonAreaBody
						projectId={projectId}
						area={location}
						editable={canEdit}
					/>
				)}
			</PageMain>
		</DisciplineBatchHost>
	);
}

export function LocationPage({
	projectId,
	locationId,
	from,
}: {
	projectId: string;
	locationId: string;
	from?: string | undefined;
}) {
	const validProject = isProjectId(projectId);
	const validLocation = isLocationId(locationId);
	const project = useQuery({
		...projectQueryOptions(projectId),
		enabled: validProject,
	});
	const location = useQuery({
		...locationQueryOptions(projectId, locationId),
		enabled: validProject && validLocation,
	});
	const structure = useQuery({
		...structureQueryOptions(projectId),
		enabled: validProject,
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
				from={from}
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
