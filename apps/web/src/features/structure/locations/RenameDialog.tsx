import type { LocationType } from "@bluprint/shared";
import { type RefObject, useId, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { cn } from "@/lib/utils";
import { isProjectDelivered } from "../../projects/api";
import { namesTakenOf } from "../api/errors";
import { useRenameLocationMutation } from "../api/structure";
import { NameDialogFrame, NameDialogLayout } from "../components/NameDialog";
import {
	nameProblem,
	renameTitle,
	type Scope,
	takenText,
	uniqueHint,
} from "./naming";

export interface RenameTarget {
	id: string;
	type: LocationType;
	name: string;
	scope: Scope;
	towerName?: string | undefined;
}

const RENAME_FAILED =
	"Não foi possível renomear.\nConfira sua conexão e tente de novo.";

interface RenameDialogProps {
	projectId: string;
	target: RenameTarget;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	returnFocus: RefObject<HTMLElement | null>;
}

function RenameContent({
	projectId,
	target,
	desktop,
	field,
	onDone,
}: {
	projectId: string;
	target: RenameTarget;
	desktop: boolean;
	field: RefObject<HTMLInputElement | null>;
	onDone: () => void;
}) {
	const formId = useId();
	const rename = useRenameLocationMutation(projectId);
	const restored = useSessionDraft("rename-location", (variables) =>
		renamed(variables, target.id),
	);
	const [name, setName] = useState(restored ?? target.name);
	const [problem, setProblem] = useState<string>();
	const saving = rename.isPending;
	const mono = target.type === "unit";

	const taken = namesTakenOf(rename.error);
	const error =
		problem ??
		(taken === undefined
			? undefined
			: takenText(target.type, name.trim(), target.scope, target.towerName));
	const failed = rename.isError && taken === undefined;

	function submit() {
		const found = nameProblem(name);
		if (found) return setProblem(found);
		if (name.trim() === target.name) return onDone();
		rename.mutate(
			{ locationId: target.id, name },
			{
				onSuccess: onDone,
				onError: (failure) => {
					if (isProjectDelivered(failure)) onDone();
				},
			},
		);
	}

	const form = (
		<form
			id={formId}
			noValidate
			className="grid gap-(--space-3)"
			onSubmit={(event) => {
				event.preventDefault();
				if (!saving) submit();
			}}
		>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>{RENAME_FAILED}</AlertDescription>
				</Alert>
			)}
			<Field data-invalid={!!error}>
				<FieldLabel htmlFor={`${formId}-name`}>Nome</FieldLabel>
				<Input
					ref={field}
					id={`${formId}-name`}
					autoComplete="off"
					enterKeyHint="done"
					autoFocus
					value={name}
					readOnly={saving}
					aria-invalid={!!error}
					aria-describedby={`${formId}-note`}
					className={cn(mono && "font-mono")}
					onFocus={(event) => event.currentTarget.select()}
					onChange={(event) => {
						setProblem(undefined);
						rename.reset();
						setName(event.target.value);
					}}
				/>
				{error ? (
					<FieldError id={`${formId}-note`}>{error}</FieldError>
				) : (
					<FieldDescription id={`${formId}-note`}>
						{uniqueHint(target.scope)}
					</FieldDescription>
				)}
			</Field>
		</form>
	);

	return (
		<NameDialogLayout
			desktop={desktop}
			title={renameTitle(target.type)}
			formId={formId}
			form={form}
			saving={saving}
			submitLabel="Salvar"
			pendingLabel="Salvando…"
			onCancel={onDone}
		/>
	);
}

function renamed(variables: unknown, locationId: string): string | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("locationId" in variables) || !("name" in variables)) return undefined;
	if (
		variables.locationId !== locationId ||
		typeof variables.name !== "string"
	) {
		return undefined;
	}
	return variables.name;
}

export function RenameDialog({
	projectId,
	target,
	open,
	onOpenChange,
	returnFocus,
}: RenameDialogProps) {
	const field = useRef<HTMLInputElement>(null);
	const clearDraft = useClearSessionDraft("rename-location");

	function changeOpen(next: boolean) {
		if (!next) clearDraft();
		onOpenChange(next);
	}

	return (
		<NameDialogFrame
			open={open}
			onOpenChange={changeOpen}
			returnFocus={returnFocus}
			field={field}
		>
			{(desktop) => (
				<RenameContent
					projectId={projectId}
					target={target}
					desktop={desktop}
					field={field}
					onDone={() => changeOpen(false)}
				/>
			)}
		</NameDialogFrame>
	);
}
