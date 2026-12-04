import type { ProjectSummary, Structure } from "@bluprint/shared";
import type { RefObject } from "react";
import type { Adding } from "../components/useAdding";
import { AddMenu } from "./AddMenu";
import { areaItems, ProjectAreas } from "./ProjectAreas";
import { TowerCards } from "./TowerCards";
import { TowerForm } from "./TowerForm";

export function SeveralTowers({
	project,
	structure,
	adding,
	towerOpener,
	canEdit,
}: {
	project: ProjectSummary;
	structure: Structure;
	adding: Adding;
	towerOpener: RefObject<HTMLButtonElement | null>;
	canEdit: boolean;
}) {
	const projectId = project.id;
	return (
		<div className="grid gap-(--space-6) md:gap-(--space-8)">
			{(canEdit || structure.towers.length > 0) && (
				<section className="grid gap-(--space-3)">
					<div className="flex items-center justify-between gap-(--space-3)">
						<h2 className="text-lg font-semibold tracking-tight">Torres</h2>
						{canEdit && (
							<AddMenu
								projectId={projectId}
								towers={structure.towers}
								adding={adding}
								towerOpener={towerOpener}
							/>
						)}
					</div>
					{structure.towers.length > 0 && (
						<TowerCards projectId={projectId} towers={structure.towers} />
					)}
					{canEdit && adding.is("tower") && (
						<TowerForm
							projectId={projectId}
							structure={structure}
							adding={adding}
						/>
					)}
				</section>
			)}
			<ProjectAreas
				project={project}
				title="Áreas comuns da obra"
				items={areaItems(projectId, structure.commonAreas, "project", canEdit)}
				adding={adding}
				menuButton={towerOpener}
				canEdit={canEdit}
			/>
		</div>
	);
}
