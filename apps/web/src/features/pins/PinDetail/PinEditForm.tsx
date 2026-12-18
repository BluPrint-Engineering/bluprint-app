import {
	type Contractor,
	PIN_TITLE_MAX_LENGTH,
	type Room,
} from "@bluprint/shared";
import type { KeyboardEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SELECT } from "@/features/structure/StructureWizard/steps/fieldStyles";
import type { PinNames } from "./PinDetail";
import { LockedFacts } from "./PinFacts";

const TEXTAREA =
	"min-h-24 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function PinEditForm({
	formId,
	number,
	names,
	title,
	description,
	roomId,
	contractorId,
	error,
	roomError,
	companyError,
	failed,
	pending,
	rooms,
	currentRoomId,
	currentContractorId,
	choices,
	onTitle,
	onDescription,
	onRoom,
	onCompany,
	onSubmit,
	onCancel,
}: {
	formId: string;
	number: number;
	names: PinNames;
	title: string;
	description: string;
	roomId: string;
	contractorId: string;
	error: string | undefined;
	roomError: string | undefined;
	companyError: string | undefined;
	failed: boolean;
	pending: boolean;
	rooms: readonly Room[];
	currentRoomId: string | null;
	currentContractorId: string | null;
	choices: readonly Contractor[];
	onTitle: (value: string) => void;
	onDescription: (value: string) => void;
	onRoom: (value: string) => void;
	onCompany: (value: string) => void;
	onSubmit: () => void;
	onCancel: () => void;
}) {
	return (
		<section
			aria-labelledby="pin-edit-title"
			className="grid content-start gap-(--space-5)"
		>
			<h2 id="pin-edit-title" className="text-lg font-semibold tracking-tight">
				Editar pin {number}
			</h2>
			<form
				id={formId}
				className="grid gap-(--space-5)"
				onSubmit={(event) => {
					event.preventDefault();
					onSubmit();
				}}
				onKeyDown={(event) => cancelOnEscape(event, pending, onCancel)}
			>
				{failed && (
					<Alert variant="destructive">
						<AlertDescription>
							{"Não foi possível salvar.\nConfira sua conexão e tente de novo."}
						</AlertDescription>
					</Alert>
				)}
				<TitleField
					id={`${formId}-title`}
					title={title}
					error={error}
					pending={pending}
					onChange={onTitle}
				/>
				<Field>
					<FieldLabel htmlFor={`${formId}-desc`}>
						Descrição{" "}
						<span className="font-normal text-muted-foreground">
							(opcional)
						</span>
					</FieldLabel>
					<textarea
						id={`${formId}-desc`}
						className={TEXTAREA}
						value={description}
						placeholder="Detalhes do problema"
						disabled={pending}
						onChange={(event) => onDescription(event.target.value)}
					/>
				</Field>
				{rooms.length > 0 && (
					<SelectField
						id={`${formId}-room`}
						label="Cômodo"
						value={roomId}
						error={roomError}
						pending={pending}
						onChange={onRoom}
						options={roomOptions(rooms, currentRoomId, names.room)}
					/>
				)}
				<SelectField
					id={`${formId}-co`}
					label="Empresa"
					value={contractorId}
					error={companyError}
					pending={pending}
					optional
					onChange={onCompany}
					options={companyOptions(choices, currentContractorId, names.company)}
				/>
				<LockedFacts
					disciplineName={names.disciplineName}
					disciplineColor={names.disciplineColor}
				/>
			</form>
			<EditActions pending={pending} formId={formId} onCancel={onCancel} />
		</section>
	);
}

function cancelOnEscape(
	event: KeyboardEvent<HTMLFormElement>,
	pending: boolean,
	onCancel: () => void,
) {
	if (event.key !== "Escape" || pending) return;
	event.preventDefault();
	event.stopPropagation();
	onCancel();
}

function EditActions({
	pending,
	formId,
	onCancel,
}: {
	pending: boolean;
	formId: string;
	onCancel: () => void;
}) {
	return (
		<div className="flex gap-(--space-2)">
			<Button
				type="button"
				variant="outline"
				size="lg"
				className="flex-1"
				disabled={pending}
				onClick={onCancel}
			>
				Cancelar
			</Button>
			<Button
				type="submit"
				form={formId}
				size="lg"
				className="flex-[2]"
				disabled={pending}
			>
				{pending ? "Salvando…" : "Salvar"}
			</Button>
		</div>
	);
}

function TitleField({
	id,
	title,
	error,
	pending,
	onChange,
}: {
	id: string;
	title: string;
	error: string | undefined;
	pending: boolean;
	onChange: (value: string) => void;
}) {
	return (
		<Field data-invalid={!!error}>
			<div className="flex items-baseline justify-between gap-2">
				<FieldLabel htmlFor={id}>Título</FieldLabel>
				<span className="text-sm text-muted-foreground tabular-nums">
					{title.length} de {PIN_TITLE_MAX_LENGTH}
				</span>
			</div>
			<Input
				id={id}
				value={title}
				maxLength={PIN_TITLE_MAX_LENGTH}
				placeholder="O que está errado?"
				aria-invalid={!!error}
				disabled={pending}
				onChange={(event) => onChange(event.target.value)}
			/>
			{error && <FieldError>{error}</FieldError>}
		</Field>
	);
}

function SelectField({
	id,
	label,
	value,
	error,
	pending,
	optional,
	options,
	onChange,
}: {
	id: string;
	label: string;
	value: string;
	error: string | undefined;
	pending: boolean;
	optional?: boolean;
	options: { value: string; label: string }[];
	onChange: (value: string) => void;
}) {
	return (
		<Field data-invalid={!!error}>
			<FieldLabel htmlFor={id}>
				{label}
				{optional && (
					<span className="font-normal text-muted-foreground"> (opcional)</span>
				)}
			</FieldLabel>
			<select
				id={id}
				className={SELECT}
				value={value}
				aria-invalid={!!error}
				disabled={pending}
				onChange={(event) => onChange(event.target.value)}
			>
				{options.map((option) => (
					<option key={option.value || "none"} value={option.value}>
						{option.label}
					</option>
				))}
			</select>
			{error && <FieldError>{error}</FieldError>}
		</Field>
	);
}

function roomOptions(
	rooms: readonly Room[],
	currentId: string | null,
	currentName: string,
) {
	const options = rooms.map((room) => ({ value: room.id, label: room.name }));
	if (currentId && !rooms.some((room) => room.id === currentId)) {
		options.unshift({ value: currentId, label: currentName });
	}
	return options;
}

function companyOptions(
	choices: readonly Contractor[],
	currentId: string | null,
	currentName: string,
) {
	const options = [
		{ value: "", label: "Sem empresa" },
		...choices.map((contractor) => ({
			value: contractor.id,
			label: contractor.name,
		})),
	];
	if (currentId && !choices.some((contractor) => contractor.id === currentId)) {
		options.push({ value: currentId, label: currentName });
	}
	return options;
}
