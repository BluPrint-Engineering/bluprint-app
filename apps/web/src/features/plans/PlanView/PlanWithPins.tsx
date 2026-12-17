import type { Discipline, LocationDetail, Plan } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { type PinFilter, PinList, pinColorOf } from "@/features/pins";
import { planPinsQueryOptions } from "@/features/pins/api/pins";
import type { PlanMarker } from "../PlanCanvas/geometry";
import { PlanImage } from "./PlanImage";

export function PlanWithPins({
	projectId,
	plan,
	rooms,
	catalog,
	filter,
	onFilterChange,
}: {
	projectId: string;
	plan: Plan;
	rooms: LocationDetail["rooms"];
	catalog: Discipline[] | undefined;
	filter: PinFilter;
	onFilterChange: (filter: PinFilter) => void;
}) {
	const pins = useQuery(planPinsQueryOptions(projectId, plan.id));
	const colorOf = pinColorOf(catalog);
	const markers = (pins.data?.items ?? [])
		.filter(({ status }) => filter === "all" || status === "pending")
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

	return (
		<>
			<div className="min-w-0 lg:col-span-2 lg:row-start-2">
				<PlanImage
					key={plan.id}
					plan={plan}
					color={
						catalog?.find(({ id }) => id === plan.disciplineId)?.color ?? null
					}
					markers={markers}
				/>
			</div>
			<PinList
				projectId={projectId}
				plan={plan}
				rooms={rooms}
				catalog={catalog}
				filter={filter}
				onFilterChange={onFilterChange}
				className="lg:col-start-3 lg:row-span-2 lg:row-start-1"
			/>
		</>
	);
}
