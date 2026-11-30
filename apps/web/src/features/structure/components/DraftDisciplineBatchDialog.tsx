import type { CreateDiscipline, Discipline } from "@bluprint/shared";
import { Check } from "lucide-react";
import { useId, useRef, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
	BATCH_PENDING,
	BATCH_SCOPE_NOTE,
	BATCH_TITLE,
	batchApplyLabel,
	batchMarkedLabel,
	batchMarkedNote,
	EMPTY_FLOOR,
	EMPTY_TOWER,
	NO_FLOORS,
	NO_TOWER,
} from "../disciplinesText";
import {
	type DisciplineLocation,
	resolveTarget,
} from "../StructureWizard/disciplineAdjustments";
import { BatchPlaceSelects } from "./BatchPlaceSelects";
import { DisciplineChecklist } from "./DisciplineChecklist";
import { FormDialog } from "./FormDialog";
import {
	NewDisciplineDialog,
	type NewDisciplineRefusal,
} from "./NewDisciplineDialog";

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

type Mode = "marked" | "floor" | "tower";

const isSpecific = ({ type }: DraftBatchDiscipline) => type !== "general";

const startsChecked = ({ type, appliesEverywhere }: DraftBatchDiscipline) =>
	type === "base" || appliesEverywhere;

const isMode = (value: string): value is Mode =>
	value === "marked" || value === "floor" || value === "tower";

function toggle(
	set: ReadonlySet<string>,
	id: string,
	next: boolean,
): ReadonlySet<string> {
	const copy = new Set(set);
	if (next) copy.add(id);
	else copy.delete(id);
	return copy;
}

export function DraftDisciplineBatchDialog({
	towers,
	locations,
	disciplines,
	limitReached,
	marked = [],
	onCreateDiscipline,
	onApply,
	onClose,
	returnFocus,
}: {
	towers: readonly DraftBatchTower[];
	locations: readonly DisciplineLocation[];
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
}) {
	const formId = useId();
	const modeId = useId();
	const [mode, setMode] = useState<Mode>(
		marked.length > 0 ? "marked" : "floor",
	);
	const [selected, setSelected] = useState<{
		towerKey?: string | undefined;
		floorId?: string | undefined;
	}>({});
	const [checked, setChecked] = useState<ReadonlySet<string>>(
		() =>
			new Set(
				disciplines
					.filter(isSpecific)
					.filter(startsChecked)
					.map(({ id }) => id),
			),
	);
	const [creating, setCreating] = useState(false);
	const newButton = useRef<HTMLButtonElement>(null);
	const disciplineSection = useRef<HTMLDivElement>(null);

	const shown = disciplines.filter(isSpecific);
	const choices = towers.map(({ key, name, floors }) => ({
		id: key,
		name,
		floors,
	}));
	const tower =
		choices.find(({ id }) => id === selected.towerKey) ?? choices[0];
	const floor =
		tower?.floors.find(({ id }) => id === selected.floorId) ?? tower?.floors[0];

	const reached = (():
		| { target: AdjustmentTarget; addresses: string[] }
		| undefined => {
		if (mode === "marked") {
			return { target: { kind: "marked" }, addresses: [...marked] };
		}
		if (mode === "floor") {
			if (!floor) return undefined;
			const target = { kind: "floor", floor: floor.id } as const;
			return { target, addresses: resolveTarget(locations, target) };
		}
		if (!tower) return undefined;
		const target = { kind: "tower", tower: tower.id } as const;
		return { target, addresses: resolveTarget(locations, target) };
	})();
	const count = reached?.addresses.length ?? 0;

	function apply() {
		if (!reached || count === 0) return;
		onApply({
			target: reached.target,
			addresses: reached.addresses,
			on: shown.filter(({ id }) => checked.has(id)).map(({ id }) => id),
			off: shown.filter(({ id }) => !checked.has(id)).map(({ id }) => id),
		});
		onClose();
	}

	async function create(discipline: CreateDiscipline) {
		const refusal = await onCreateDiscipline(discipline);
		if (refusal) return refusal;
		setChecked((current) => new Set(current).add(discipline.id));
		setCreating(false);
		return undefined;
	}

	const modes: { value: Mode; label: string }[] = [
		...(marked.length > 0
			? [{ value: "marked" as const, label: batchMarkedLabel(marked.length) }]
			: []),
		{ value: "floor", label: "Um andar" },
		{ value: "tower", label: "Uma torre" },
	];

	return (
		<>
			<FormDialog
				title={BATCH_TITLE}
				submitLabel={batchApplyLabel(count)}
				SubmitIcon={Check}
				pendingLabel={BATCH_PENDING}
				pending={false}
				submitDisabled={count === 0}
				formId={formId}
				onSubmit={apply}
				onClose={onClose}
				returnFocus={returnFocus}
			>
				<div className="grid gap-(--space-3)">
					<span id={modeId} className="text-sm font-medium">
						Onde
					</span>
					<ToggleGroup
						type="single"
						aria-labelledby={modeId}
						value={mode}
						onValueChange={(next) => {
							if (isMode(next)) setMode(next);
						}}
						className="w-full"
					>
						{modes.map(({ value, label }) => (
							<ToggleGroupItem key={value} value={value} className="flex-1">
								{label}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
					{mode !== "marked" && (
						<BatchPlaceSelects
							formId={formId}
							towers={choices}
							tower={tower}
							floor={floor}
							showFloor={mode === "floor"}
							disabled={false}
							onTower={(towerKey) =>
								setSelected({
									towerKey,
									floorId: choices.find(({ id }) => id === towerKey)?.floors[0]
										?.id,
								})
							}
							onFloor={(floorId) =>
								setSelected({ towerKey: tower?.id, floorId })
							}
						/>
					)}
					{mode === "marked" && (
						<p className="text-sm text-pretty text-muted-foreground">
							{batchMarkedNote(marked.length)}
						</p>
					)}
					{mode !== "marked" && towers.length === 0 && (
						<p className="text-sm text-pretty text-muted-foreground">
							{NO_TOWER}
						</p>
					)}
					{mode === "floor" && tower && tower.floors.length === 0 && (
						<p className="text-sm text-pretty text-muted-foreground">
							{NO_FLOORS}
						</p>
					)}
					{mode === "floor" && floor && count === 0 && (
						<p className="text-sm text-pretty text-muted-foreground">
							{EMPTY_FLOOR}
						</p>
					)}
					{mode === "tower" && tower && count === 0 && (
						<p className="text-sm text-pretty text-muted-foreground">
							{EMPTY_TOWER}
						</p>
					)}
					{mode !== "marked" && (
						<p className="text-sm text-pretty text-muted-foreground">
							{BATCH_SCOPE_NOTE}
						</p>
					)}
				</div>
				<div ref={disciplineSection} className="grid gap-(--space-3)">
					<span className="text-sm font-medium">Disciplinas</span>
					<DisciplineChecklist
						label="Disciplinas do lote"
						disciplines={shown}
						checked={checked}
						onToggle={(id, next) =>
							setChecked((current) => toggle(current, id, next))
						}
						atLimit={limitReached}
						onNew={() => setCreating(true)}
						newRef={newButton}
					/>
				</div>
			</FormDialog>
			{creating && (
				<NewDisciplineDialog
					existing={disciplines}
					onCreate={create}
					onClose={() => setCreating(false)}
					returnFocus={() =>
						newButton.current ??
						[
							...(disciplineSection.current?.querySelectorAll<HTMLElement>(
								'[role="checkbox"]',
							) ?? []),
						].at(-1)
					}
				/>
			)}
		</>
	);
}
