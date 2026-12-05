import type { ProjectSummary, StructureCommonArea } from "@bluprint/shared";
import type { RefObject } from "react";
import { AddReservedRow } from "../locations/AddReservedRow";
import { LocationList } from "../locations/LocationList";
import { LocationMenu } from "../locations/LocationMenu";
import { NO_CHILDREN } from "../locations/removeText";
import type { Adding } from "../locations/useAdding";

export function areaItems(
	projectId: string,
	areas: StructureCommonArea[],
	scope: "project" | "tower",
	canEdit: boolean,
) {
	return areas.map((area) => ({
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
					scope,
				}}
			/>
		),
	}));
}

export function ProjectAreas({
	project,
	title,
	items,
	adding,
	menuButton,
	canEdit,
}: {
	project: ProjectSummary;
	title: string;
	items: ReturnType<typeof areaItems>;
	adding: Adding;
	menuButton: RefObject<HTMLButtonElement | null>;
	canEdit: boolean;
}) {
	if (!canEdit && items.length === 0) return null;
	return (
		<LocationList
			projectId={project.id}
			title={title}
			items={items}
			footer={
				canEdit && (
					<AddReservedRow
						project={project}
						adding={adding}
						kind="project-area"
						type="common_area"
						parentId={null}
						label="Adicionar área comum"
						suggestion=""
						scope="project"
						menuButton={menuButton}
					/>
				)
			}
		/>
	);
}
