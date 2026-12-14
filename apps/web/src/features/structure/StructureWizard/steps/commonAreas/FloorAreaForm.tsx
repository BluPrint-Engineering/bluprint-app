import { tidyLocationName } from "@bluprint/shared";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	type FloorChoice,
	floorAreaProblem,
	sameAreaFloor,
	towerFloorChoices,
} from "../../draft/areaFloor";
import { typologyLimitReached } from "../../draft/wizardDraftEdits";
import type {
	AreaFloor,
	TowerDraft,
	WizardDraft,
} from "../../draft/wizardDraftFormat";
import { listedFloorAreas } from "../../draft/wizardDraftValidation";
import { CommonAreaTypologySelect } from "../CommonAreaTypologySelect";
import { SELECT } from "../fieldStyles";
import type { FloorAreaInput } from "./floorAreaInput";

type FormErrors = { name?: string; floor?: string };

function choiceValue(floor: AreaFloor): string {
	switch (floor.kind) {
		case "numbered":
			return String(floor.number);
		case "ground":
			return "ground";
		case "basement":
			return `basement-${floor.depth}`;
		default: {
			const unreachable: never = floor;
			return unreachable;
		}
	}
}

function chosenFloor(
	choices: FloorChoice[],
	floor: AreaFloor | null,
	towerGone: boolean,
): AreaFloor | null {
	if (towerGone) return null;
	if (!floor) return choices[0]?.floor ?? null;
	return choices.some((choice) => sameAreaFloor(choice.floor, floor))
		? floor
		: null;
}

function resolvedTower(
	draft: WizardDraft,
	towerKey: string,
): TowerDraft | undefined {
	return draft.towers.find((item) => item.key === towerKey) ?? draft.towers[0];
}

function FloorAreaPlace({
	draft,
	tower,
	choices,
	floor,
	lost,
	error,
	onChange,
	value,
}: {
	draft: WizardDraft;
	tower: TowerDraft | undefined;
	choices: FloorChoice[];
	floor: AreaFloor | null;
	lost: boolean;
	error: string | undefined;
	onChange: (value: FloorAreaInput) => void;
	value: FloorAreaInput;
}) {
	return (
		<div className="grid grid-cols-2 items-start gap-(--space-3)">
			{draft.towers.length > 1 && (
				<Field>
					<FieldLabel htmlFor="floor-area-tower">Torre</FieldLabel>
					<select
						id="floor-area-tower"
						className={SELECT}
						value={tower?.key ?? ""}
						onChange={(event) =>
							onChange({
								...value,
								tower: event.target.value,
								floor: null,
							})
						}
					>
						{draft.towers.map((option) => (
							<option key={option.key} value={option.key}>
								{option.name}
							</option>
						))}
					</select>
				</Field>
			)}
			<Field data-invalid={error !== undefined}>
				<FieldLabel htmlFor="floor-area-floor">Andar</FieldLabel>
				<select
					id="floor-area-floor"
					className={SELECT}
					aria-invalid={error !== undefined}
					value={floor ? choiceValue(floor) : ""}
					onChange={(event) => {
						const picked = choices.find(
							(choice) => choiceValue(choice.floor) === event.target.value,
						);
						if (picked) {
							onChange({
								...value,
								tower: tower?.key ?? value.tower,
								floor: picked.floor,
							});
						}
					}}
				>
					{lost && (
						<option value="" disabled>
							Escolha o andar
						</option>
					)}
					{choices.map((choice) => (
						<option
							key={choiceValue(choice.floor)}
							value={choiceValue(choice.floor)}
						>
							{choice.label}
						</option>
					))}
				</select>
				{error && <FieldError>{error}</FieldError>}
			</Field>
		</div>
	);
}

function formErrors(
	draft: WizardDraft,
	value: FloorAreaInput,
	name: string,
	lost: boolean,
): FormErrors {
	const found: FormErrors = {};
	if (name === "") found.name = "Informe o nome da área comum.";
	if (!value.floor) {
		found.floor = lost
			? "Escolha o andar."
			: "Confira os andares da torre primeiro.";
		return found;
	}
	const problem = floorAreaProblem(
		draft,
		{ tower: value.tower, floor: value.floor, name },
		listedFloorAreas(draft),
	);
	if (problem?.field === "name") found.name = problem.message;
	if (problem?.field === "floor") found.floor = problem.message;
	return found;
}

export function FloorAreaForm({
	draft,
	value,
	onChange,
	onAdd,
	onCancel,
	commonTypes,
	onCreateType,
}: {
	draft: WizardDraft;
	value: FloorAreaInput;
	onChange: (value: FloorAreaInput) => void;
	onAdd: (area: FloorAreaInput & { floor: AreaFloor }) => void;
	onCancel: () => void;
	commonTypes: { key: string; name: string }[];
	onCreateType: (select: HTMLSelectElement) => void;
}) {
	const [errors, setErrors] = useState<FormErrors>({});
	const tower = resolvedTower(draft, value.tower);
	const choices = tower ? towerFloorChoices(tower, draft.numbering) : [];
	const towerGone =
		value.tower !== "" &&
		!draft.towers.some((item) => item.key === value.tower);
	const floor = chosenFloor(choices, value.floor, towerGone);
	const lost =
		(towerGone || value.floor !== null) && floor === null && choices.length > 0;

	function submit(event: React.FormEvent) {
		event.preventDefault();
		const name = tidyLocationName(value.name);
		const placed = { ...value, tower: tower?.key ?? "", floor };
		const found = formErrors(draft, placed, name, lost);
		setErrors(found);
		if (Object.keys(found).length > 0 || !placed.floor) return;
		onAdd({ ...placed, name, floor: placed.floor });
	}

	return (
		<form
			onSubmit={submit}
			noValidate
			aria-label="Área comum num andar"
			className="grid gap-(--space-3) rounded-lg bg-background p-(--space-4) shadow-(--ring-hairline)"
		>
			<Field data-invalid={errors.name !== undefined}>
				<FieldLabel htmlFor="floor-area-name">Nome da área comum</FieldLabel>
				<Input
					id="floor-area-name"
					autoComplete="off"
					maxLength={60}
					placeholder="Ex.: Terraço"
					aria-invalid={errors.name !== undefined}
					value={value.name}
					onChange={(event) => onChange({ ...value, name: event.target.value })}
				/>
				{errors.name && <FieldError>{errors.name}</FieldError>}
			</Field>
			<FloorAreaPlace
				draft={draft}
				tower={tower}
				choices={choices}
				floor={floor}
				lost={lost}
				value={value}
				error={errors.floor}
				onChange={onChange}
			/>
			<CommonAreaTypologySelect
				id="floor-area-typology"
				label="Tipologia da área comum"
				value={value.typology}
				options={commonTypes}
				createDisabled={typologyLimitReached(draft)}
				onChange={(key) => onChange({ ...value, typology: key })}
				onCreate={onCreateType}
			/>
			<div className="flex gap-(--space-2)">
				<Button type="submit" variant="outline">
					Adicionar ao andar
				</Button>
				<Button type="button" variant="ghost" onClick={onCancel}>
					Cancelar
				</Button>
			</div>
		</form>
	);
}
