import {
	BATCH_SCOPE_NOTE,
	EMPTY_FLOOR,
	EMPTY_TOWER,
	NO_FLOORS,
	NO_TOWER,
} from "../disciplinesText";
import { BatchModeToggle } from "./BatchModeToggle";
import { BatchNote } from "./BatchNote";
import { BatchPlaceSelects } from "./BatchPlaceSelects";
import { LocationBatchPlaceList } from "./LocationBatchPlaceList";
import type { LocationBatchMode } from "./locationBatchTarget";
import type { LocationBatchPlace } from "./useLocationBatchPlace";

const MODES: { value: LocationBatchMode; label: string }[] = [
	{ value: "locations", label: "Locais" },
	{ value: "floor", label: "Um andar" },
	{ value: "tower", label: "Uma torre" },
];

export function LocationBatchWhere({
	formId,
	place,
	ownName,
	disabled,
}: {
	formId: string;
	place: LocationBatchPlace;
	ownName: string;
	disabled: boolean;
}) {
	const { mode, towers, tower, floor, places, targetIds } = place;
	return (
		<div className="grid gap-(--space-3)">
			<BatchModeToggle
				modes={MODES}
				value={mode}
				disabled={disabled}
				onChange={place.setMode}
			/>
			<BatchPlaceSelects
				formId={formId}
				towers={towers}
				tower={tower}
				floor={floor}
				showFloor={mode !== "tower"}
				disabled={disabled}
				onTower={place.chooseTower}
				onFloor={place.chooseFloor}
			/>
			{towers.length === 0 && mode !== "locations" && (
				<BatchNote>{NO_TOWER}</BatchNote>
			)}
			{tower && tower.floors.length === 0 && mode !== "tower" && (
				<BatchNote>{NO_FLOORS}</BatchNote>
			)}
			{mode === "locations" && (
				<LocationBatchPlaceList
					place={place}
					ownName={ownName}
					disabled={disabled}
				/>
			)}
			{mode === "floor" && floor && places.length === 0 && (
				<BatchNote>{EMPTY_FLOOR}</BatchNote>
			)}
			{mode === "tower" && tower && targetIds.length === 0 && (
				<BatchNote>{EMPTY_TOWER}</BatchNote>
			)}
			{mode !== "locations" && <BatchNote>{BATCH_SCOPE_NOTE}</BatchNote>}
		</div>
	);
}
