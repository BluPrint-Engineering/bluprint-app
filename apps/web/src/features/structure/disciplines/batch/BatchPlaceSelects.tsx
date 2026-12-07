import { Field, FieldLabel } from "@/components/ui/field";
import { SELECT } from "../../StructureWizard/steps/fieldStyles";

interface Named {
	id: string;
	name: string;
}

export interface BatchPlaceTower extends Named {
	floors: readonly Named[];
}

export function BatchPlaceSelects({
	formId,
	towers,
	tower,
	floor,
	showFloor,
	disabled,
	onTower,
	onFloor,
}: {
	formId: string;
	towers: readonly BatchPlaceTower[];
	tower: BatchPlaceTower | undefined;
	floor: Named | undefined;
	showFloor: boolean;
	disabled: boolean;
	onTower: (towerId: string) => void;
	onFloor: (floorId: string) => void;
}) {
	return (
		<>
			{towers.length > 1 && (
				<Field>
					<FieldLabel htmlFor={`${formId}-tower`}>Torre</FieldLabel>
					<select
						id={`${formId}-tower`}
						className={SELECT}
						value={tower?.id}
						disabled={disabled}
						onChange={(event) => onTower(event.target.value)}
					>
						{towers.map(({ id, name }) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
				</Field>
			)}
			{showFloor && tower && tower.floors.length > 0 && (
				<Field>
					<FieldLabel htmlFor={`${formId}-floor`}>Andar</FieldLabel>
					<select
						id={`${formId}-floor`}
						className={SELECT}
						value={floor?.id}
						disabled={disabled}
						onChange={(event) => onFloor(event.target.value)}
					>
						{tower.floors.map(({ id, name }) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
				</Field>
			)}
		</>
	);
}
