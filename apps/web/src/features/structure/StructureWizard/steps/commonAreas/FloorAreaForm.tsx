import { tidyLocationName } from "@bluprint/shared";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { typologyLimitReached } from "../../draft/wizardDraftEdits";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import {
	floorAreaProblem,
	listedFloorAreas,
} from "../../draft/wizardDraftValidation";
import { CommonAreaTypologySelect } from "../CommonAreaTypologySelect";
import { SELECT } from "../fieldStyles";
import type { FloorAreaInput } from "./floorAreaInput";

type FormErrors = { name?: string; floor?: string };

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
	return (
		<div className="grid grid-cols-2 items-start gap-(--space-3)">
			{draft.towers.length > 1 && (
				<Field>
					<FieldLabel htmlFor="floor-area-tower">Torre</FieldLabel>
					<select
						id="floor-area-tower"
						className={SELECT}
						value={value.tower}
						onChange={(event) =>
							onChange({ ...value, tower: Number(event.target.value) })
						}
					>
						{draft.towers.map((option, index) => (
							<option key={option.key} value={index}>
								{option.name}
							</option>
						))}
					</select>
				</Field>
			)}
			<Field data-invalid={error !== undefined}>
				<FieldLabel htmlFor="floor-area-floor">Andar</FieldLabel>
				<Input
					id="floor-area-floor"
					inputMode="numeric"
					autoComplete="off"
					maxLength={3}
					aria-invalid={error !== undefined}
					value={value.floor}
					onChange={(event) =>
						onChange({
							...value,
							floor: event.target.value.replace(/\D/g, ""),
						})
					}
				/>
				{error && <FieldError>{error}</FieldError>}
			</Field>
		</div>
	);
}

function formErrors(
	draft: WizardDraft,
	{ tower, floor }: FloorAreaInput,
	name: string,
): FormErrors {
	const found: FormErrors = {};
	if (name === "") found.name = "Informe o nome da área comum.";
	if (floor === "") found.floor = "Informe o andar.";
	else {
		const problem = floorAreaProblem(
			draft,
			{ tower, floor, name },
			listedFloorAreas(draft),
		);
		if (problem) found[problem.field] = problem.message;
	}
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
	onAdd: (area: FloorAreaInput) => void;
	onCancel: () => void;
	commonTypes: { key: string; name: string }[];
	onCreateType: (select: HTMLSelectElement) => void;
}) {
	const [errors, setErrors] = useState<FormErrors>({});

	function submit(event: React.FormEvent) {
		event.preventDefault();
		const { tower, floor, typology } = value;
		const name = tidyLocationName(value.name);
		const found = formErrors(draft, value, name);
		setErrors(found);
		if (Object.keys(found).length > 0) return;
		onAdd({ tower, floor, name, typology });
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
