import type {
	ProjectSummary,
	Structure,
	StructureTower,
} from "@bluprint/shared";
import { Layers, ListPlus } from "lucide-react";
import type { RefObject } from "react";
import { StateBlock } from "@/components/StateBlock";
import { Button } from "@/components/ui/button";
import {
	AddFloorsLink,
	NO_FLOORS_DESCRIPTION,
} from "../components/AddFloorsLink";
import { Facade, FacadeCard } from "../components/Facade";
import type { Adding } from "../components/useAdding";
import { PROJECT_ORIGIN } from "../LocationPage/origin";
import { AddMenu } from "./AddMenu";
import { areaItems, ProjectAreas } from "./ProjectAreas";
import { TowerForm } from "./TowerForm";

export function SingleTower({
	project,
	structure,
	tower,
	adding,
	towerOpener,
	canEdit,
}: {
	project: ProjectSummary;
	structure: Structure;
	tower: StructureTower;
	adding: Adding;
	towerOpener: RefObject<HTMLButtonElement | null>;
	canEdit: boolean;
}) {
	const projectId = project.id;
	const items = [
		...areaItems(projectId, tower.commonAreas, "tower", canEdit),
		...areaItems(projectId, structure.commonAreas, "project", canEdit),
	];
	const showAreas = canEdit || items.length > 0;

	return (
		<div
			className={
				showAreas
					? "grid gap-(--space-6) md:grid-cols-[minmax(0,1fr)_320px] md:items-start md:gap-(--space-8)"
					: "grid gap-(--space-6)"
			}
		>
			<section className="grid min-w-0 content-start gap-(--space-3)">
				<div className="flex items-center justify-between gap-(--space-3)">
					<h2 className="text-lg font-semibold tracking-tight">Fachada</h2>
					{canEdit && (
						<div className="flex items-center gap-(--space-2)">
							{tower.floors.length > 0 && (
								<Button asChild variant="outline">
									<AddFloorsLink projectId={projectId} towerId={tower.id}>
										<ListPlus className="size-4.5" aria-hidden="true" />
										Adicionar andares
									</AddFloorsLink>
								</Button>
							)}
							<AddMenu
								projectId={projectId}
								towers={structure.towers}
								adding={adding}
								towerOpener={towerOpener}
							/>
						</div>
					)}
				</div>
				{canEdit && adding.is("tower") && (
					<TowerForm
						projectId={projectId}
						structure={structure}
						adding={adding}
					/>
				)}
				{tower.floors.length > 0 ? (
					<FacadeCard>
						<Facade
							projectId={projectId}
							tower={tower}
							label="Fachada"
							from={PROJECT_ORIGIN}
						/>
					</FacadeCard>
				) : (
					<StateBlock
						icon={Layers}
						title="A obra ainda não tem andares"
						description={
							canEdit
								? NO_FLOORS_DESCRIPTION
								: "Os andares aparecem aqui quando alguém da equipe adicionar."
						}
					>
						{canEdit && (
							<Button asChild size="lg" className="max-md:w-full">
								<AddFloorsLink projectId={projectId} towerId={tower.id}>
									<ListPlus className="size-5" aria-hidden="true" />
									Adicionar andares
								</AddFloorsLink>
							</Button>
						)}
					</StateBlock>
				)}
			</section>
			<ProjectAreas
				project={project}
				title="Áreas comuns"
				items={items}
				adding={adding}
				menuButton={towerOpener}
				canEdit={canEdit}
			/>
		</div>
	);
}
