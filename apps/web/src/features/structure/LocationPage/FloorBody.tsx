import type {
	LocationDetail,
	ProjectSummary,
	StructureFloor,
	StructureTower,
} from "@bluprint/shared";
import { AddReservedRow } from "../locations/AddReservedRow";
import { LocationList } from "../locations/LocationList";
import { LocationMenu } from "../locations/LocationMenu";
import { nextUnitName } from "../locations/naming";
import { NO_CHILDREN } from "../locations/removeText";
import type { Adding } from "../locations/useAdding";
import { DisciplinesCard } from "./DisciplinesCard";
import { typologyLine } from "./typologyLine";

function unitItems(
	projectId: string,
	floor: StructureFloor,
	towerName: string | undefined,
	canEdit: boolean,
) {
	return floor.units.map((unit) => ({
		id: unit.id,
		name: unit.name,
		meta: typologyLine(unit),
		menu: canEdit && (
			<LocationMenu
				projectId={projectId}
				label={`Ações da unidade ${unit.name}`}
				duplicate={{ type: "unit", id: unit.id }}
				movable
				removal={{ counts: NO_CHILDREN }}
				target={{
					id: unit.id,
					type: "unit",
					name: unit.name,
					scope: "tower",
					towerName,
				}}
			/>
		),
	}));
}

function areaItems(projectId: string, floor: StructureFloor, canEdit: boolean) {
	return floor.commonAreas.map((area) => ({
		id: area.id,
		name: area.name,
		menu: canEdit && (
			<LocationMenu
				projectId={projectId}
				label={`Ações da área comum ${area.name}`}
				removal={{ counts: NO_CHILDREN }}
				target={{
					id: area.id,
					type: "common_area",
					name: area.name,
					scope: "floor",
				}}
			/>
		),
	}));
}

export function FloorBody({
	project,
	location,
	tower,
	floor,
	towerName,
	adding,
	canEdit,
}: {
	project: ProjectSummary;
	location: LocationDetail;
	tower: StructureTower;
	floor: StructureFloor;
	towerName: string | undefined;
	adding: Adding;
	canEdit: boolean;
}) {
	const projectId = project.id;
	const units = unitItems(projectId, floor, towerName, canEdit);
	const areas = areaItems(projectId, floor, canEdit);

	return (
		<div className="grid gap-(--space-6) md:grid-cols-2 md:items-start md:gap-(--space-8)">
			<LocationList
				projectId={projectId}
				title="Unidades"
				items={units}
				mono
				empty="Nenhuma unidade neste andar."
				footer={
					canEdit && (
						<AddReservedRow
							project={project}
							adding={adding}
							kind="floor-unit"
							type="unit"
							scope="tower"
							label="Adicionar unidade"
							parentId={floor.id}
							towerName={towerName}
							suggestion={nextUnitName(
								floor.name,
								floor.units.map((unit) => unit.name),
								tower.floors.flatMap((each) =>
									each.units.map((unit) => unit.name),
								),
							)}
						/>
					)
				}
			/>
			<div className="grid content-start gap-(--space-6)">
				<DisciplinesCard
					projectId={projectId}
					location={location}
					editable={canEdit}
				/>
				{(canEdit || areas.length > 0) && (
					<LocationList
						projectId={projectId}
						title="Áreas comuns do andar"
						items={areas}
						footer={
							canEdit && (
								<AddReservedRow
									project={project}
									adding={adding}
									kind="floor-area"
									type="common_area"
									parentId={floor.id}
									label="Adicionar área comum"
									suggestion=""
									scope="floor"
								/>
							)
						}
					/>
				)}
			</div>
		</div>
	);
}
