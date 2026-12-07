import {
	BATCH_SCOPE_NOTE,
	batchMarkedLabel,
	batchMarkedNote,
	EMPTY_FLOOR,
	EMPTY_TOWER,
	NO_FLOORS,
	NO_TOWER,
} from "../disciplinesText";
import { BatchModeToggle } from "./BatchModeToggle";
import { BatchNote } from "./BatchNote";
import { BatchPlaceSelects } from "./BatchPlaceSelects";
import type { DraftBatchMode, DraftBatchPlace } from "./useDraftBatchPlace";

export function DraftBatchWhere({
	formId,
	place,
	markedCount,
}: {
	formId: string;
	place: DraftBatchPlace;
	markedCount: number;
}) {
	const { mode, choices, tower, floor, reached } = place;
	const count = reached?.addresses.length ?? 0;
	const modes: { value: DraftBatchMode; label: string }[] = [
		...(markedCount > 0
			? [{ value: "marked" as const, label: batchMarkedLabel(markedCount) }]
			: []),
		{ value: "floor", label: "Um andar" },
		{ value: "tower", label: "Uma torre" },
	];

	return (
		<div className="grid gap-(--space-3)">
			<BatchModeToggle modes={modes} value={mode} onChange={place.setMode} />
			{mode !== "marked" && (
				<BatchPlaceSelects
					formId={formId}
					towers={choices}
					tower={tower}
					floor={floor}
					showFloor={mode === "floor"}
					disabled={false}
					onTower={place.chooseTower}
					onFloor={place.chooseFloor}
				/>
			)}
			{mode === "marked" && (
				<BatchNote>{batchMarkedNote(markedCount)}</BatchNote>
			)}
			{mode !== "marked" && choices.length === 0 && (
				<BatchNote>{NO_TOWER}</BatchNote>
			)}
			{mode === "floor" && tower && tower.floors.length === 0 && (
				<BatchNote>{NO_FLOORS}</BatchNote>
			)}
			{mode === "floor" && floor && count === 0 && (
				<BatchNote>{EMPTY_FLOOR}</BatchNote>
			)}
			{mode === "tower" && tower && count === 0 && (
				<BatchNote>{EMPTY_TOWER}</BatchNote>
			)}
			{mode !== "marked" && <BatchNote>{BATCH_SCOPE_NOTE}</BatchNote>}
		</div>
	);
}
