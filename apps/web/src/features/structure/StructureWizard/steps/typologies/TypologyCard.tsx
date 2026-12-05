import { MAX_ROOMS_PER_TYPOLOGY } from "@bluprint/shared";
import { X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { plural } from "../../../plural";
import { RoomList } from "../../../rooms/RoomList";
import { RoomSuggestField } from "../../../rooms/RoomSuggestField";
import type { Edit } from "../../draft/useWizardDraft";
import { withoutTypology } from "../../draft/wizardDraftEdits";
import type { TypologyDraft } from "../../draft/wizardDraftFormat";
import {
	type DraftErrors,
	typologyFieldId,
} from "../../draft/wizardDraftValidation";
import { FOCUS_CARD } from "../useGoToField";

export const typologyCardId = (key: string) => `${key}-card`;

function TypologyNameRow({
	typology,
	label,
	errors,
	edit,
}: {
	typology: TypologyDraft;
	label: string;
	errors: DraftErrors;
	edit: Edit;
}) {
	const id = typologyFieldId(typology.key);
	const error = errors[id];
	return (
		<div className="flex items-end gap-(--space-2)">
			<Field data-invalid={error !== undefined} className="min-w-0 flex-1">
				<FieldLabel htmlFor={id}>Nome da tipologia</FieldLabel>
				<Input
					id={id}
					autoComplete="off"
					maxLength={60}
					aria-invalid={error !== undefined}
					aria-describedby={error ? `${id}-error` : undefined}
					value={typology.name}
					onChange={(event) => {
						const name = event.target.value;
						edit(
							(draft) => ({
								...draft,
								typologies: draft.typologies.map((other) =>
									other.key === typology.key ? { ...other, name } : other,
								),
							}),
							id,
						);
					}}
				/>
				{error && <FieldError id={`${id}-error`}>{error}</FieldError>}
			</Field>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				aria-label={`Tirar ${label}`}
				onClick={() => edit((draft) => withoutTypology(draft, typology.key))}
			>
				<X className="size-5" aria-hidden="true" />
			</Button>
		</div>
	);
}

export function TypologyCard({
	typology,
	errors,
	edit,
	used,
	onCopy,
	copyDisabled,
}: {
	typology: TypologyDraft;
	errors: DraftErrors;
	edit: Edit;
	used: readonly string[];
	onCopy: (opener: HTMLElement) => void;
	copyDisabled: boolean;
}) {
	const [typed, setTyped] = useState("");
	const change = (update: (current: TypologyDraft) => TypologyDraft) =>
		edit((draft) => ({
			...draft,
			typologies: draft.typologies.map((other) =>
				other.key === typology.key ? update(other) : other,
			),
		}));
	const label = typology.name.trim() || "tipologia";

	return (
		<div
			id={typologyCardId(typology.key)}
			tabIndex={-1}
			className={cn(
				"grid content-start gap-(--space-3) rounded-lg bg-background p-(--space-4) shadow-(--ring-hairline)",
				FOCUS_CARD,
			)}
		>
			<TypologyNameRow
				typology={typology}
				label={label}
				errors={errors}
				edit={edit}
			/>
			<span className="text-sm text-muted-foreground">
				{plural(typology.rooms.length, "cômodo", "cômodos")}
			</span>
			<RoomList
				rooms={typology.rooms.map((name) => ({ id: name, name }))}
				onRemove={(index) =>
					change((current) => ({
						...current,
						rooms: current.rooms.filter((_, at) => at !== index),
					}))
				}
			/>
			<RoomSuggestField
				label="Novo cômodo"
				value={typed}
				onValueChange={setTyped}
				onAdd={(name) => {
					change((current) => ({
						...current,
						rooms: [...current.rooms, name],
					}));
					setTyped("");
				}}
				used={used}
				present={typology.rooms}
				presentLabel="Já está nesta tipologia"
				duplicateMessage="Esse cômodo já está na tipologia."
				maxItems={MAX_ROOMS_PER_TYPOLOGY}
				maxMessage={`Uma tipologia tem até ${MAX_ROOMS_PER_TYPOLOGY} cômodos.`}
			/>
			<Button
				type="button"
				variant="outline"
				className="justify-self-start"
				aria-label={`Copiar ${label}`}
				disabled={copyDisabled}
				onClick={(event) => onCopy(event.currentTarget)}
			>
				Copiar
			</Button>
		</div>
	);
}
