import { MAX_LOCATIONS_PER_REQUEST } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { type RefObject, useId, useRef } from "react";
import { useClearSessionDraft } from "@/features/auth";
import { refetchUnlessJustRead } from "@/lib/api";
import { projectQueryOptions } from "../../projects/api";
import { ChangeReservationDialog } from "../../projects/reservation/ChangeReservationDialog";
import {
	projectUnitsQueryOptions,
	structureQueryOptions,
} from "../api/structure";
import { NameDialogFrame, NameDialogLayout } from "../components/NameDialog";
import { DuplicateCount } from "./DuplicateCount";
import { DuplicateForm } from "./DuplicateForm";
import {
	type DuplicateKind,
	type DuplicateSource,
	findDuplicateSource,
	locationsCopied,
	reserveUsedByCopy,
	sourceName,
	suggestedCopyName,
} from "./duplicate";
import { duplicateOpener, locationOf } from "./duplicateDrafts";
import { duplicateTitle, duplicateTooLargeText } from "./duplicateText";
import { type Scope, uniqueHint } from "./naming";
import { useDuplicate } from "./useDuplicate";
import { useDuplicateName } from "./useDuplicateName";
import { useDuplicateReservation } from "./useDuplicateReservation";

const SCOPES: Record<DuplicateKind, Scope> = {
	tower: "project",
	floor: "tower",
	unit: "tower",
};

export interface DuplicateTarget {
	type: DuplicateKind;
	id: string;
}

interface DuplicateDialogProps {
	projectId: string;
	target: DuplicateTarget;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	returnFocus: RefObject<HTMLElement | null>;
}

function DuplicateContent({
	projectId,
	source,
	several,
	suggestion,
	desktop,
	field,
	onDone,
}: {
	projectId: string;
	source: DuplicateSource;
	several: boolean;
	suggestion: string;
	desktop: boolean;
	field: RefObject<HTMLInputElement | null>;
	onDone: () => void;
}) {
	const formId = useId();
	const project = useQuery(projectQueryOptions(projectId));
	const units = useQuery(projectUnitsQueryOptions(projectId));
	const { duplicate, taken, failureText, submit } = useDuplicate(
		projectId,
		source,
		onDone,
	);
	const { reserving, setReserving, alterReservation } =
		useDuplicateReservation(source);
	const saving = duplicate.isPending;
	const admin = project.data?.role === "admin";
	const title = duplicateTitle(source.type, sourceName(source));
	const naming = useDuplicateName({
		source,
		suggestion,
		scope: SCOPES[source.type],
		towerName: several ? source.tower.name : undefined,
		taken,
	});

	const toCreate = reserveUsedByCopy(source);
	const remaining = units.data?.remaining;
	const over = remaining !== undefined && toCreate > remaining;
	const locations = locationsCopied(source);
	const tooLarge = locations > MAX_LOCATIONS_PER_REQUEST;

	function save() {
		const finalName = naming.check();
		if (finalName !== undefined) submit(finalName);
	}

	const form = (
		<DuplicateForm
			formId={formId}
			field={field}
			name={naming.name}
			onNameChange={(next) => {
				naming.change(next);
				duplicate.reset();
			}}
			saving={saving}
			mono={source.type === "unit"}
			error={naming.error}
			hint={uniqueHint(SCOPES[source.type])}
			failure={failureText}
			otherNames={naming.otherNames}
			count={
				<DuplicateCount
					id={`${formId}-count`}
					title={title}
					toCreate={toCreate}
					remaining={remaining}
					over={over}
					pending={units.isPending}
					admin={admin}
					alterReservation={alterReservation}
					onAlterReservation={() => setReserving(true)}
				/>
			}
			tooLarge={tooLarge ? duplicateTooLargeText(locations) : undefined}
			onSubmit={save}
		/>
	);

	return (
		<>
			<NameDialogLayout
				desktop={desktop}
				title={title}
				formId={formId}
				form={form}
				saving={saving}
				submitLabel="Duplicar"
				pendingLabel="Duplicando…"
				SubmitIcon={Copy}
				submitDisabled={over || tooLarge}
				onCancel={onDone}
			/>
			{admin && project.data && (
				<ChangeReservationDialog
					project={project.data}
					open={reserving}
					onOpenChange={setReserving}
					returnFocus={alterReservation}
					onSaved={() => void units.refetch()}
					opener={duplicateOpener(locationOf(source))}
				/>
			)}
		</>
	);
}

export function DuplicateDialog({
	projectId,
	target,
	open,
	onOpenChange,
	returnFocus,
}: DuplicateDialogProps) {
	const structure = useQuery({
		...structureQueryOptions(projectId),
		refetchOnMount: refetchUnlessJustRead,
	});
	const field = useRef<HTMLInputElement>(null);
	const clearDraft = useClearSessionDraft("duplicate-location");
	const source =
		structure.data &&
		findDuplicateSource(structure.data, target.type, target.id);

	if (!source || !structure.data) return null;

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
				<DuplicateContent
					projectId={projectId}
					source={source}
					several={structure.data.towers.length > 1}
					suggestion={suggestedCopyName(source, structure.data)}
					desktop={desktop}
					field={field}
					onDone={() => changeOpen(false)}
				/>
			)}
		</NameDialogFrame>
	);
}
