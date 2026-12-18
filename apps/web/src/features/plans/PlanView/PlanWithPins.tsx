import type { LocationDetail, Plan } from "@bluprint/shared";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import {
	acceptPinComment,
	acceptPinEdit,
	isShown,
	type MovablePin,
	MoveBar,
	type MoveFlow,
	NewPinForm,
	newPinBlock,
	newPinSetup,
	type PinFilter,
	PinSide,
	type PlanPins,
	type PlanPinsRead,
	pinColorOf,
	useIsSavingPin,
	useNewPinDraft,
	usePlanPins,
} from "@/features/pins";
import { useIsWide } from "@/lib/useIsDesktop";
import { cn } from "@/lib/utils";
import type { Fraction, PlanMarker } from "../PlanCanvas/geometry";
import { PlanImage } from "./PlanImage";
import { PlanMenu } from "./PlanMenu/PlanMenu";

const NEW_PIN = "new-pin";
const SIDE_COLUMN = "lg:col-start-3 lg:row-span-2 lg:row-start-1";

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

function draftMarker(
	draft: { x: number; y: number; disciplineId: string },
	setup: { colorOf: (disciplineId: string) => string },
): PlanMarker {
	return {
		id: NEW_PIN,
		x: draft.x,
		y: draft.y,
		color: setup.colorOf(draft.disciplineId),
	};
}

function usePinSelection() {
	const editDraft = useSessionDraft("update-pin", acceptPinEdit);
	const commentDraft = useSessionDraft("comment-pin", acceptPinComment);
	const clearComment = useClearSessionDraft("comment-pin");
	const clearEdit = useClearSessionDraft("update-pin");
	const [selectedId, setSelectedId] = useState<string | null>(
		editDraft?.pinId ?? commentDraft?.pinId ?? null,
	);
	const [editing, setEditing] = useState(editDraft !== undefined);
	return {
		selectedId,
		editing,
		open(id: string) {
			if (id !== selectedId) clearComment();
			clearEdit();
			setSelectedId(id);
			setEditing(false);
		},
		close() {
			clearComment();
			clearEdit();
			setSelectedId(null);
			setEditing(false);
		},
		edit: () => setEditing(true),
		leaveEdit() {
			clearEdit();
			setEditing(false);
		},
	};
}

const planColumn = (moving: boolean) =>
	cn(
		"min-w-0 lg:col-span-2 lg:row-start-2",
		moving && "max-md:pb-(--bottom-bar-height)",
	);

function useScrollToPlan(
	plan: RefObject<HTMLElement | null>,
	picking: boolean,
	wide: boolean,
) {
	useEffect(() => {
		if (picking && !wide) plan.current?.scrollIntoView();
	}, [plan, picking, wide]);
}

function PinsPanel({
	projectId,
	plan,
	rooms,
	read,
	filter,
	onFilterChange,
	selection,
	canEdit,
}: {
	projectId: string;
	plan: Plan;
	rooms: LocationDetail["rooms"];
	read: PlanPinsRead;
	filter: PinFilter;
	onFilterChange: (filter: PinFilter) => void;
	selection: ReturnType<typeof usePinSelection>;
	canEdit: boolean;
}) {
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
			className={SIDE_COLUMN}
		/>
	);
}

export function PlanWithPins({
	projectId,
	plan,
	location,
	planColor,
	filter,
	onFilterChange,
	canEdit,
	revisions,
	move,
}: {
	projectId: string;
	plan: Plan;
	location: Pick<LocationDetail, "disciplines" | "rooms">;
	planColor: string | null;
	filter: PinFilter;
	onFilterChange: (filter: PinFilter) => void;
	canEdit: boolean;
	revisions: readonly Plan[];
	move: MoveFlow;
}) {
	const read = usePlanPins(projectId, plan.id);
	const selection = usePinSelection();
	const newPin = useNewPinDraft(plan);
	const saving = useIsSavingPin(projectId);
	const wide = useIsWide();
	const planSection = useRef<HTMLElement>(null);
	const setup = read.data && newPinSetup(plan, location, read.data);
	const { draft } = newPin;
	const { selectedId } = selection;
	const markers = read.data ? markersOf(read.data, filter, selectedId) : [];
	const blocked = newPinBlock(canEdit, setup);
	const formOpen = draft !== null;

	useScrollToPlan(planSection, formOpen || move.moving !== null, wide);

	function place(fraction: Fraction) {
		selection.close();
		newPin.place(fraction);
	}

	function startMove(pin: MovablePin) {
		selection.close();
		newPin.close();
		move.start(pin, plan);
	}

	function close() {
		newPin.close();
		planSection.current?.focus();
	}

	return (
		<>
			<div className={planColumn(move.moving !== null)}>
				<PlanImage
					ref={planSection}
					key={plan.id}
					plan={plan}
					color={planColor}
					markers={markers}
					selectedId={selectedId}
					draft={draft && setup ? draftMarker(draft, setup) : undefined}
					compact={formOpen || selectedId !== null}
					short={formOpen && !wide}
					menu={
						canEdit && (
							<PlanMenu
								projectId={projectId}
								plan={plan}
								pinCount={read.data?.items.length}
								revisions={revisions}
								onMove={startMove}
							/>
						)
					}
					onMarkerSelect={formOpen || move.moving ? undefined : selection.open}
					onPlanTap={
						move.moving
							? move.place
							: setup && !blocked && !saving && !selection.editing
								? place
								: undefined
					}
				/>
			</div>
			{move.moving ? (
				<MoveBar flow={move} moving={move.moving} className={SIDE_COLUMN} />
			) : draft && setup ? (
				<NewPinForm
					projectId={projectId}
					draft={draft}
					setup={setup}
					restored={newPin.restored}
					blocked={blocked}
					onDisciplineChange={newPin.pickDiscipline}
					onCancel={close}
					onSaved={close}
					className={SIDE_COLUMN}
				/>
			) : (
				<PinsPanel
					projectId={projectId}
					plan={plan}
					rooms={location.rooms}
					read={read}
					filter={filter}
					onFilterChange={onFilterChange}
					selection={selection}
					canEdit={canEdit}
				/>
			)}
		</>
	);
}
