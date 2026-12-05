import type { Structure } from "@bluprint/shared";
import { AddRow } from "../locations/AddRow";
import { ListCard, ListRow } from "../locations/LocationList";
import { nextTowerName } from "../locations/naming";
import type { Adding } from "../locations/useAdding";

export function TowerForm({
	projectId,
	structure,
	adding,
}: {
	projectId: string;
	structure: Structure;
	adding: Adding;
}) {
	return (
		<ListCard>
			<ListRow>
				<AddRow
					projectId={projectId}
					adding={adding}
					kind="tower"
					type="tower"
					parentId={null}
					label="Adicionar torre"
					fieldLabel="Nome da torre"
					suggestion={nextTowerName(structure.towers.map(({ name }) => name))}
					scope="project"
				/>
			</ListRow>
		</ListCard>
	);
}
