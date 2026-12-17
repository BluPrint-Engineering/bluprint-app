import type { LocationDetail, Plan } from "@bluprint/shared";
import {
	isShown,
	type PinFilter,
	PinList,
	type PlanPins,
	pinColorOf,
	usePlanPins,
} from "@/features/pins";
import type { PlanMarker } from "../PlanCanvas/geometry";
import { PlanImage } from "./PlanImage";

function markersOf({ items, catalog }: PlanPins, filter: PinFilter) {
	const colorOf = pinColorOf(catalog);
	return items
		.filter((pin) => isShown(pin, filter))
		.map(
			(pin): PlanMarker => ({
				id: pin.id,
				number: pin.number,
				x: pin.x,
				y: pin.y,
				color: colorOf(pin.disciplineId),
				done: pin.status === "completed",
			}),
		);
}

export function PlanWithPins({
	projectId,
	plan,
	rooms,
	planColor,
	filter,
	onFilterChange,
}: {
	projectId: string;
	plan: Plan;
	rooms: LocationDetail["rooms"];
	planColor: string | null;
	filter: PinFilter;
	onFilterChange: (filter: PinFilter) => void;
}) {
	const read = usePlanPins(projectId, plan.id);
	const markers = read.data ? markersOf(read.data, filter) : [];

	return (
		<>
			<div className="min-w-0 lg:col-span-2 lg:row-start-2">
				<PlanImage
					key={plan.id}
					plan={plan}
					color={planColor}
					markers={markers}
				/>
			</div>
			<PinList
				read={read}
				plan={plan}
				rooms={rooms}
				filter={filter}
				onFilterChange={onFilterChange}
				className="lg:col-start-3 lg:row-span-2 lg:row-start-1"
			/>
		</>
	);
}
