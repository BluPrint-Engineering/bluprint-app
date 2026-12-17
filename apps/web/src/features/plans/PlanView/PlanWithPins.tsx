import type { LocationDetail, Plan } from "@bluprint/shared";
import { useState } from "react";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import {
	acceptPinComment,
	acceptPinEdit,
	isShown,
	type PinFilter,
	PinSide,
	type PlanPins,
	pinColorOf,
	usePlanPins,
} from "@/features/pins";
import type { PlanMarker } from "../PlanCanvas/geometry";
import { PlanImage } from "./PlanImage";

function markersOf(
	{ items, catalog }: PlanPins,
	filter: PinFilter,
	selectedId: string | null,
) {
	const colorOf = pinColorOf(catalog);
	return items
		.filter((pin) => isShown(pin, filter) || pin.id === selectedId)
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
	canEdit,
}: {
	projectId: string;
	plan: Plan;
	rooms: LocationDetail["rooms"];
	planColor: string | null;
	filter: PinFilter;
	onFilterChange: (filter: PinFilter) => void;
	canEdit: boolean;
}) {
	const read = usePlanPins(projectId, plan.id);
	const editDraft = useSessionDraft("update-pin", acceptPinEdit);
	const commentDraft = useSessionDraft("comment-pin", acceptPinComment);
	const clearComment = useClearSessionDraft("comment-pin");
	const [selectedId, setSelectedId] = useState<string | null>(
		editDraft?.pinId ?? commentDraft?.pinId ?? null,
	);
	const [editing, setEditing] = useState(editDraft !== undefined);
	const markers = read.data ? markersOf(read.data, filter, selectedId) : [];

	function open(id: string) {
		if (id !== selectedId) clearComment();
		setSelectedId(id);
		setEditing(false);
	}

	function close() {
		clearComment();
		setSelectedId(null);
		setEditing(false);
	}

	return (
		<>
			<div className="min-w-0 lg:col-span-2 lg:row-start-2">
				<PlanImage
					key={plan.id}
					plan={plan}
					color={planColor}
					markers={markers}
					selectedId={selectedId}
					compact={selectedId !== null}
					onMarkerSelect={open}
				/>
			</div>
			<PinSide
				projectId={projectId}
				plan={plan}
				rooms={rooms}
				pins={read.data}
				read={read}
				filter={filter}
				onFilterChange={onFilterChange}
				selectedId={selectedId}
				editing={editing}
				canEdit={canEdit}
				onOpen={open}
				onClose={close}
				onEdit={() => setEditing(true)}
				onLeaveEdit={() => setEditing(false)}
				className="lg:col-start-3 lg:row-span-2 lg:row-start-1"
			/>
		</>
	);
}
