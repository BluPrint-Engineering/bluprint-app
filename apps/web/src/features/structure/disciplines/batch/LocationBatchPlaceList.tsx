import { CheckRow } from "../../components/CheckRow";
import { BATCH_PLACES_NOTE, EMPTY_FLOOR } from "../disciplinesText";
import { BatchNote } from "./BatchNote";
import type { LocationBatchPlace } from "./useLocationBatchPlace";

export function LocationBatchPlaceList({
	place,
	ownName,
	disabled,
}: {
	place: LocationBatchPlace;
	ownName: string;
	disabled: boolean;
}) {
	const { floor, places, ownRow, chosen } = place;
	return (
		<>
			{(ownRow || places.length > 0) && (
				<ul
					aria-label="Locais"
					className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)"
				>
					{ownRow && (
						<CheckRow
							checked={place.includeOwn}
							disabled={disabled}
							onCheckedChange={place.setIncludeOwn}
						>
							{ownName} · este local
						</CheckRow>
					)}
					{places.map(({ id, name }) => (
						<CheckRow
							key={id}
							checked={chosen.has(id)}
							disabled={disabled}
							onCheckedChange={(next) => place.choosePlace(id, next)}
						>
							{name}
						</CheckRow>
					))}
				</ul>
			)}
			{floor && places.length === 0 && <BatchNote>{EMPTY_FLOOR}</BatchNote>}
			{places.length > 0 && <BatchNote>{BATCH_PLACES_NOTE}</BatchNote>}
		</>
	);
}
