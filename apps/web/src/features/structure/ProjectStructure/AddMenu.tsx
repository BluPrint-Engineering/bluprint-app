import type { Structure, StructureTower } from "@bluprint/shared";
import { Building2, Plus } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AssistantMenuItem } from "../components/AddFloorsLink";
import { AddRow } from "../components/AddRow";
import { ListCard, ListRow } from "../components/LocationList";
import type { Adding } from "../components/useAdding";
import { nextTowerName } from "../naming";

export function AddMenu({
	projectId,
	towers,
	adding,
	towerOpener,
}: {
	projectId: string;
	towers: StructureTower[];
	adding: Adding;
	towerOpener: Ref<HTMLButtonElement>;
}) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button ref={towerOpener} variant="outline">
					<Plus className="size-4.5" aria-hidden="true" />
					Adicionar
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				className="w-60"
				onCloseAutoFocus={(event) => {
					if (adding.is("tower") || adding.is("project-area")) {
						event.preventDefault();
					}
				}}
			>
				<DropdownMenuItem onSelect={() => adding.open("tower")}>
					<Building2 className="size-4.5" aria-hidden="true" />
					Torre
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={() => adding.open("project-area", "menu")}>
					<Plus className="size-4.5" aria-hidden="true" />
					Área comum da obra
				</DropdownMenuItem>
				{towers.length > 0 && <DropdownMenuSeparator />}
				<AssistantMenuItem projectId={projectId} towers={towers} />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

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
