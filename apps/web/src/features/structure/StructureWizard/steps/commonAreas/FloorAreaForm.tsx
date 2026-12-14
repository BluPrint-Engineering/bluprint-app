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
import type { AreaFloor, WizardDraft } from "../../draft/wizardDraftFormat";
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
		default: {
			const unreachable: never = floor;
			return unreachable;
		}
	}
}

function chosenFloor(
	choices: FloorChoice[],
	floor: AreaFloor | null,
): AreaFloor | null {
	if (floor && choices.some((choice) => sameAreaFloor(choice.floor, floor))) {
		return floor;
	}
	return choices[0]?.floor ?? null;
}

function FloorAreaPlace({
	draft,
	value,
	error,
	onChange,
}: {
	draft: WizardDraft;
	value: FloorAreaInput;
	error: string | undefined;
	onChange: (value: FloorAreaInput) => void;
}) {
	const tower =
		draft.towers.find((item) => item.key === value.tower) ?? draft.towers[0];
	const choices = tower ? towerFloorChoices(tower, draft.numbering) : [];
	const floor = chosenFloor(choices, value.floor);
	return (
		<div className="grid grid-cols-2 items-start gap-(--space-3)">
			{draft.towers.length > 1 && (
				<Field>
					<FieldLabel htmlFor="floor-area-tower">Torre</FieldLabel>
					<select
						id="floor-area-tower"
						className={SELECT}
						value={tower?.key ?? ""}
						onChange={(event) => {
							const next = draft.towers.find(
								(item) => item.key === event.target.value,
							);
							const nextChoices = next
								? towerFloorChoices(next, draft.numbering)
								: [];
							onChange({
								...value,
								tower: event.target.value,
								floor: nextChoices[0]?.floor ?? null,
							});
						}}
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
						if (picked) onChange({ ...value, floor: picked.floor });
					}}
				>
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
): FormErrors {
	const found: FormErrors = {};
	if (name === "") found.name = "Informe o nome da área comum.";
	if (!value.floor) {
		found.floor = "Confira os andares da torre primeiro.";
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
	const tower =
		draft.towers.find((item) => item.key === value.tower) ?? draft.towers[0];
	const floor = chosenFloor(
		tower ? towerFloorChoices(tower, draft.numbering) : [],
		value.floor,
	);

	function submit(event: React.FormEvent) {
		event.preventDefault();
		const name = tidyLocationName(value.name);
		const placed = { ...value, floor };
		const found = formErrors(draft, placed, name);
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
				value={{ ...value, floor }}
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
