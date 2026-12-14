import type { CreateDiscipline, Discipline } from "@bluprint/shared";
import { Check } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { FormDialog } from "../../components/FormDialog";
import {
	type DisciplineAdjustment,
	type DisciplineLocation,
	disciplinesByLocation,
} from "../../StructureWizard/draft/disciplineAdjustments";
import {
	BATCH_HELP,
	BATCH_PENDING,
	BATCH_TITLE,
	batchApplyLabel,
} from "../disciplinesText";
import {
	NewDisciplineDialog,
	type NewDisciplineRefusal,
} from "../NewDisciplineDialog";
import { BatchDisciplinesSection } from "./BatchDisciplinesSection";
import { useBatchChoices } from "./batchChoices";
import { DraftBatchWhere } from "./DraftBatchWhere";
import { boxesIn } from "./useChecklistFocus";
import { useDraftBatchPlace } from "./useDraftBatchPlace";

export type AdjustmentTarget =
	| { kind: "floor"; floor: string }
	| { kind: "tower"; tower: string }
	| { kind: "marked" };

export interface AppliedAdjustment {
	target: AdjustmentTarget;
	addresses: string[];
	on: string[];
	off: string[];
}

export interface DraftBatchTower {
	key: string;
	name: string;
	floors: readonly { id: string; name: string }[];
}

export type DraftBatchDiscipline = Pick<
	Discipline,
	"id" | "name" | "type" | "appliesEverywhere"
>;

interface Props {
	towers: readonly DraftBatchTower[];
	locations: readonly DisciplineLocation[];
	adjustments: readonly DisciplineAdjustment[];
	disciplines: readonly DraftBatchDiscipline[];
	limitReached: boolean;
	marked?: readonly string[] | undefined;
	onCreateDiscipline: (
		discipline: CreateDiscipline,
	) =>
		| NewDisciplineRefusal
		| undefined
		| Promise<NewDisciplineRefusal | undefined>;
	onApply: (adjustment: AppliedAdjustment) => void;
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
}

export function DraftDisciplineBatchDialog({
	towers,
	locations,
	adjustments,
	disciplines,
	limitReached,
	marked = [],
	onCreateDiscipline,
	onApply,
	onClose,
	returnFocus,
}: Props) {
	const formId = useId();
	const [creating, setCreating] = useState(false);
	const newButton = useRef<HTMLButtonElement>(null);
	const disciplineSection = useRef<HTMLDivElement>(null);
	const place = useDraftBatchPlace(towers, locations, marked);
	const { reached } = place;
	const count = reached?.addresses.length ?? 0;
	const disciplinesAt = useMemo(
		() => disciplinesByLocation(locations, disciplines, adjustments),
		[locations, disciplines, adjustments],
	);
	const shown = disciplines.filter(({ type }) => type !== "general");
	const boxes = useBatchChoices(shown, (id) => ({
		on: (reached?.addresses ?? []).filter((address) =>
			disciplinesAt.get(address)?.includes(id),
		).length,
		of: count,
	}));
	const changes = boxes.on.length + boxes.off.length;

	function apply() {
		if (!reached || count === 0 || changes === 0) return;
		onApply({
			target: reached.target,
			addresses: reached.addresses,
			on: boxes.on,
			off: boxes.off,
		});
		onClose();
	}

	async function create(discipline: CreateDiscipline) {
		const refusal = await onCreateDiscipline(discipline);
		if (refusal) return refusal;
		boxes.turnOn(discipline.id);
		setCreating(false);
		return undefined;
	}

	return (
		<>
			<FormDialog
				title={BATCH_TITLE}
				help={BATCH_HELP}
				submitLabel={batchApplyLabel(count)}
				SubmitIcon={Check}
				pendingLabel={BATCH_PENDING}
				pending={false}
				submitDisabled={count === 0 || changes === 0}
				formId={formId}
				onSubmit={apply}
				onClose={onClose}
				returnFocus={returnFocus}
			>
				<DraftBatchWhere
					formId={formId}
					place={place}
					markedCount={marked.length}
				/>
				<BatchDisciplinesSection
					ref={disciplineSection}
					rows={boxes.rows}
					onToggle={boxes.toggle}
					atLimit={limitReached}
					onNew={() => setCreating(true)}
					newRef={newButton}
				/>
			</FormDialog>
			{creating && (
				<NewDisciplineDialog
					existing={disciplines}
					onCreate={create}
					onClose={() => setCreating(false)}
					returnFocus={() =>
						newButton.current ?? boxesIn(disciplineSection.current).at(-1)
					}
				/>
			)}
		</>
	);
}
