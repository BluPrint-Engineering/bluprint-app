import type { Structure } from "@bluprint/shared";
import { AddRow } from "../components/AddRow";
import { ListCard, ListRow } from "../components/LocationList";
import type { Adding } from "../components/useAdding";
import { nextTowerName } from "../naming";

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
