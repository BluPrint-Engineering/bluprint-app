import type { LocationDetail, Plan } from "@bluprint/shared";
import type { ComponentProps } from "react";
import {
	type MovablePin,
	MoveBar,
	type MoveFlow,
	NewPinForm,
	type PinFilter,
	PinSide,
	type PlanPins,
	type PlanPinsRead,
	pinColorOf,
	RevisionRow,
} from "@/features/pins";
import type { PinSelection } from "./usePinSelection";

export const SIDE_COLUMN = "lg:col-start-3 lg:row-span-2 lg:row-start-1";

const moveColor = (data: PlanPins | undefined, disciplineId: string) =>
	pinColorOf(data?.catalog ?? [])(disciplineId);

export function PlanSide({
	projectId,
	plan,
	rooms,
	read,
	filter,
	onFilterChange,
	selection,
	canEdit,
	revisions,
	move,
	newPin,
	onStartMove,
}: {
	projectId: string;
	plan: Plan;
	rooms: LocationDetail["rooms"];
	read: PlanPinsRead;
	filter: PinFilter;
	onFilterChange: (filter: PinFilter) => void;
	selection: PinSelection;
	canEdit: boolean;
	revisions: readonly Plan[];
	move: MoveFlow;
	newPin: ComponentProps<typeof NewPinForm> | null;
	onStartMove: (pin: MovablePin) => void;
}) {
	if (move.moving) {
		return (
			<MoveBar
				flow={move}
				moving={move.moving}
				color={moveColor(read.data, move.moving.pin.disciplineId)}
				className={SIDE_COLUMN}
			/>
		);
	}
	if (newPin) return <NewPinForm {...newPin} className={SIDE_COLUMN} />;
	return (
		<PinSide
			projectId={projectId}
			plan={plan}
			rooms={rooms}
			pins={read.data}
			read={read}
			filter={filter}
			onFilterChange={onFilterChange}
			selectedId={selection.selectedId}
			editing={selection.editing}
			canEdit={canEdit}
			onOpen={selection.open}
			onClose={selection.close}
			onEdit={selection.edit}
			onLeaveEdit={selection.leaveEdit}
			aboveList={
				canEdit && (
					<RevisionRow
						projectId={projectId}
						revisions={revisions}
						rooms={rooms}
						onMove={onStartMove}
					/>
				)
			}
			className={SIDE_COLUMN}
		/>
	);
}
