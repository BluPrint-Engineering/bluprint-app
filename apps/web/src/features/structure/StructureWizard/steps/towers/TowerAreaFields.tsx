import type { Edit } from "../../draft/useWizardDraft";
import { typologyLimitReached, withTower } from "../../draft/wizardDraftEdits";
import type { TowerDraft, WizardDraft } from "../../draft/wizardDraftFormat";
import { CommonAreaTypologySelect } from "../CommonAreaTypologySelect";
import { CheckField } from "./CheckField";

export type CreateCommonType = (
	select: HTMLSelectElement,
	apply: (draft: WizardDraft, key: string) => WizardDraft,
) => void;

type TypeField = "entranceTypology" | "hallTypology";

interface TowerAreaProps {
	tower: TowerDraft;
	index: number;
	draft: WizardDraft;
	edit: Edit;
	commonTypes: { key: string; name: string }[];
	onCreateType: CreateCommonType;
}

function TowerTypeSelect({
	id,
	label,
	field,
	index,
	draft,
	edit,
	commonTypes,
	onCreateType,
	value,
}: Omit<TowerAreaProps, "tower"> & {
	id: string;
	label: string;
	field: TypeField;
	value: string | null;
}) {
	return (
		<CommonAreaTypologySelect
			id={id}
			label={label}
			value={value}
			options={commonTypes}
			createDisabled={typologyLimitReached(draft)}
			onChange={(key) =>
				edit((current) =>
					withTower(current, index, (other) => ({ ...other, [field]: key })),
				)
			}
			onCreate={(select) =>
				onCreateType(select, (current, key) =>
					withTower(current, index, (other) => ({ ...other, [field]: key })),
				)
			}
		/>
	);
}

export function HallFields({
	hallDescription,
	...props
}: TowerAreaProps & { hallDescription: string | undefined }) {
	const { tower, index, edit } = props;
	return (
		<>
			<CheckField
				id={`tower-${index}-hall`}
				label="Hall em cada andar"
				description={
					hallDescription ||
					"Um Hall em cada andar da torre. Cada um usa 1 da reserva."
				}
				checked={tower.hall}
				onCheckedChange={(hall) =>
					edit((current) =>
						withTower(current, index, (other) => ({ ...other, hall })),
					)
				}
			/>
			{tower.hall && (
				<TowerTypeSelect
					{...props}
					id={`tower-${index}-hall-type`}
					label="Tipologia dos halls (opcional)"
					field="hallTypology"
					value={tower.hallTypology}
				/>
			)}
		</>
	);
}

export function GroundFields(props: TowerAreaProps) {
	const { tower, index, edit } = props;
	return (
		<>
			<CheckField
				id={`tower-${index}-ground`}
				label="Térreo sem unidades"
				description="Com hall de entrada"
				checked={tower.ground}
				onCheckedChange={(ground) =>
					edit((current) =>
						withTower(current, index, (other) => ({ ...other, ground })),
					)
				}
			/>
			{tower.ground && (
				<TowerTypeSelect
					{...props}
					id={`tower-${index}-entrance-type`}
					label="Tipologia do hall de entrada (opcional)"
					field="entranceTypology"
					value={tower.entranceTypology}
				/>
			)}
		</>
	);
}
