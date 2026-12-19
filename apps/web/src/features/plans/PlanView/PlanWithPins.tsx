import type { ListedPlan, LocationDetail, Plan } from "@bluprint/shared";
import { type RefObject, useEffect, useRef } from "react";
import {
	isShown,
	type MovablePin,
	type MoveFlow,
	MoveHint,
	newPinBlock,
	newPinSetup,
	type PinFilter,
	type PlanPins,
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
import { PlanSide } from "./PlanSide";
import { usePinSelection } from "./usePinSelection";

const NEW_PIN = "new-pin";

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
	plan: ListedPlan;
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
					projectId={projectId}
					color={planColor}
					markers={markers}
					selectedId={selectedId}
					draft={draft && setup ? draftMarker(draft, setup) : undefined}
					compact={formOpen || selectedId !== null}
					short={formOpen && !wide}
					hint={move.moving && <MoveHint number={move.moving.pin.number} />}
					menu={
						canEdit && (
							<PlanMenu
								projectId={projectId}
								plan={plan}
								pinCount={read.data?.items.length}
								revisions={revisions}
								rooms={location.rooms}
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
			<PlanSide
				projectId={projectId}
				plan={plan}
				rooms={location.rooms}
				read={read}
				filter={filter}
				onFilterChange={onFilterChange}
				selection={selection}
				canEdit={canEdit}
				revisions={revisions}
				move={move}
				newPin={
					draft && setup
						? {
								projectId,
								draft,
								setup,
								restored: newPin.restored,
								blocked,
								onDisciplineChange: newPin.pickDiscipline,
								onCancel: close,
								onSaved: close,
							}
						: null
				}
				onStartMove={startMove}
			/>
		</>
	);
}
