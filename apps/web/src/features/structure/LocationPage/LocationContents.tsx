import type { LocationDetail, ProjectSummary } from "@bluprint/shared";
import type { RefObject } from "react";
import type { Adding } from "../locations/useAdding";
import { CommonAreaBody } from "./CommonAreaBody";
import { FloorBody } from "./FloorBody";
import type { locationPlace } from "./locationPlace";
import { TowerBody } from "./TowerBody";
import { UnitBody } from "./UnitBody";

export function LocationContents({
	project,
	location,
	place,
	adding,
	pageMenu,
	canEdit,
}: {
	project: ProjectSummary;
	location: LocationDetail;
	place: ReturnType<typeof locationPlace>;
	adding: Adding;
	pageMenu: RefObject<HTMLButtonElement | null>;
	canEdit: boolean;
}) {
	const { tower, floorTower, floor, towerName } = place;
	if (tower)
		return (
			<TowerBody
				project={project}
				location={location}
				tower={tower}
				towerName={towerName}
				adding={adding}
				menuButton={pageMenu}
				canEdit={canEdit}
			/>
		);
	if (floor && floorTower)
		return (
			<FloorBody
				project={project}
				location={location}
				tower={floorTower}
				floor={floor}
				towerName={towerName}
				adding={adding}
				canEdit={canEdit}
			/>
		);
	if (location.type === "unit")
		return (
			<UnitBody projectId={project.id} unit={location} editable={canEdit} />
		);
	if (location.type === "common_area")
		return (
			<CommonAreaBody
				projectId={project.id}
				area={location}
				editable={canEdit}
			/>
		);
	return null;
}
