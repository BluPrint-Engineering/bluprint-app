import {
	type CreateDiscipline,
	DISCIPLINE_NAME_MAX_LENGTH,
	sameRoomName,
} from "@bluprint/shared";
import { Info, Plus } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { uuidV7 } from "@/lib/uuidV7";
import { FormDialog } from "../components/FormDialog";
import { DisciplineScopeField, type Scope } from "./DisciplineScopeField";

export interface ExistingDiscipline {
	id: string;
	name: string;
}

export type NewDisciplineRefusal =
	| { nameTakenAs: string }
	| { limitReached: true };

export const DISCIPLINE_LIMIT_TEXT =
	"Esta obra já tem 10 disciplinas extras, o máximo.";

const GENERAL = "Geral";

const takenText = (name: string) => `${name} já existe nesta obra.`;

function nameError(
	name: string,
	others: readonly ExistingDiscipline[],
): string | undefined {
	if (name === "") return "Informe o nome.";
	if (name.length > DISCIPLINE_NAME_MAX_LENGTH) {
		return `Use até ${DISCIPLINE_NAME_MAX_LENGTH} caracteres.`;
	}
	if (sameRoomName(name, GENERAL)) {
		return "Geral vale em todo local e não entra na lista.";
	}
	const existing = others.find((each) => sameRoomName(each.name, name));
	return existing === undefined ? undefined : takenText(existing.name);
}

export function NewDisciplineDialog({
	existing,
	initial,
	onCreate,
	onClose,
	returnFocus,
	turnedOnHere = false,
}: {
	existing: readonly ExistingDiscipline[];
	initial?: CreateDiscipline | undefined;
	onCreate: (
		discipline: CreateDiscipline,
	) => Promise<NewDisciplineRefusal | undefined>;
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
	turnedOnHere?: boolean;
}) {
	const formId = useId();
	const [id] = useState(() => initial?.id ?? uuidV7());
	const [name, setName] = useState(initial?.name ?? "");
	const [scope, setScope] = useState<Scope | undefined>(
		initial && (initial.appliesEverywhere ? "everywhere" : "where-on"),
	);
	const [error, setError] = useState<string>();
	const [limitReached, setLimitReached] = useState(false);
	const [failed, setFailed] = useState(false);
	const [pending, setPending] = useState(false);
	const sending = useRef(false);

	async function submit() {
		if (sending.current || scope === undefined) return;
		const trimmed = name.trim();
		const invalid = nameError(
			trimmed,
			existing.filter((each) => each.id !== id),
		);
		if (invalid) return setError(invalid);

		sending.current = true;
		setPending(true);
		setFailed(false);
		try {
			const refusal = await onCreate({
				id,
				name: trimmed,
				appliesEverywhere: scope === "everywhere",
			});
			if (refusal && "nameTakenAs" in refusal) {
				setError(takenText(refusal.nameTakenAs));
			} else if (refusal) {
				setLimitReached(true);
			}
		} catch {
			setFailed(true);
		} finally {
			sending.current = false;
			setPending(false);
		}
	}

	return (
		<FormDialog
			title="Nova disciplina"
			submitLabel="Criar"
			SubmitIcon={Plus}
			pendingLabel="Criando…"
			pending={pending}
			submitDisabled={scope === undefined || limitReached}
			formId={formId}
			onSubmit={() => void submit()}
			onClose={onClose}
			returnFocus={returnFocus}
		>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>
						Não foi possível criar a disciplina. Confira a conexão e tente de
						novo.
					</AlertDescription>
				</Alert>
			)}
			{limitReached && (
				<Alert>
					<Info aria-hidden="true" />
					<AlertDescription>{DISCIPLINE_LIMIT_TEXT}</AlertDescription>
				</Alert>
			)}
			<Field data-invalid={!!error}>
				<FieldLabel htmlFor={`${formId}-name`}>Nome</FieldLabel>
				<Input
					id={`${formId}-name`}
					autoComplete="off"
					enterKeyHint="done"
					maxLength={DISCIPLINE_NAME_MAX_LENGTH + 20}
					value={name}
					disabled={pending}
					aria-invalid={!!error}
					aria-describedby={`${formId}-name-hint`}
					onChange={(event) => {
						setError(undefined);
						setName(event.target.value);
					}}
				/>
				{error ? (
					<FieldError id={`${formId}-name-hint`}>{error}</FieldError>
				) : (
					<FieldDescription id={`${formId}-name-hint`}>
						Ex.: Pintura, Gesso, Impermeabilização.
					</FieldDescription>
				)}
			</Field>
			<DisciplineScopeField
				formId={formId}
				value={scope}
				disabled={pending}
				turnedOnHere={turnedOnHere}
				onChange={setScope}
			/>
			<p className="text-sm text-pretty text-muted-foreground">
				Essa escolha não muda depois. Andares e torres começam só com Hidráulica
				e Elétrica.
			</p>
			<p className="text-sm text-pretty text-muted-foreground">
				Cor e planta própria se ajustam na configuração da obra, em Disciplinas.
			</p>
		</FormDialog>
	);
}
