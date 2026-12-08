import type { ProjectSummary } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { LoadFailure } from "@/components/LoadFailure";
import { firstLoadState } from "@/lib/firstLoadState";
import { isBlankStructure, structureQueryOptions } from "../api/structure";
import { useReopenRestoredAdd } from "../locations/AddRow";
import { useAdding, useFocusOnClose } from "../locations/useAdding";
import { BlankStructure } from "./BlankStructure";
import { ProjectHomeSkeleton } from "./ProjectHomeSkeleton";
import { SeveralTowers } from "./SeveralTowers";
import { SingleTower } from "./SingleTower";

export function ProjectStructure({ project }: { project: ProjectSummary }) {
	const query = useQuery(structureQueryOptions(project.id));
	const adding = useAdding();
	const towerOpener = useFocusOnClose<HTMLButtonElement>(adding.is("tower"));
	useReopenRestoredAdd(adding, "tower", null, "tower");
	const canEdit = project.status !== "delivered";

	if (query.data) {
		const structure = query.data;
		if (isBlankStructure(structure)) {
			return (
				<BlankStructure
					project={project}
					structure={structure}
					adding={adding}
					towerOpener={towerOpener}
					canEdit={canEdit}
				/>
			);
		}

		const [onlyTower] = structure.towers;
		return structure.towers.length === 1 && onlyTower ? (
			<SingleTower
				project={project}
				structure={structure}
				tower={onlyTower}
				adding={adding}
				towerOpener={towerOpener}
				canEdit={canEdit}
			/>
		) : (
			<SeveralTowers
				project={project}
				structure={structure}
				adding={adding}
				towerOpener={towerOpener}
				canEdit={canEdit}
			/>
		);
	}

	const state = firstLoadState(query);
	return state === "loading" ? (
		<ProjectHomeSkeleton />
	) : (
		<LoadFailure
			state={state}
			title="Não foi possível carregar a obra"
			onRetry={() => query.refetch()}
		/>
	);
}
