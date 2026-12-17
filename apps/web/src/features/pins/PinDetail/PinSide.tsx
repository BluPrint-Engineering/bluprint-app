import type { Pin, Plan, Room } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { Skeleton } from "@/components/ui/skeleton";
import { useClearSessionDraft } from "@/features/auth";
import { firstLoadState } from "@/lib/firstLoadState";
import { pinQueryOptions } from "../api/pins";
import { PinList } from "../PinList/PinList";
import type { PinFilter } from "../PinList/pinFilter";
import type { PlanPins, PlanPinsRead } from "../PinList/usePlanPins";
import { namesOf, PinDetail } from "./PinDetail";
import { PinEdit } from "./PinEdit";

export function PinSide({
	projectId,
	plan,
	rooms,
	pins,
	read,
	filter,
	onFilterChange,
	selectedId,
	editing,
	canEdit,
	onOpen,
	onClose,
	onEdit,
	onLeaveEdit,
	className,
}: {
	projectId: string;
	plan: Plan;
	rooms: readonly Room[];
	pins: PlanPins | undefined;
	read: PlanPinsRead;
	filter: PinFilter;
	onFilterChange: (filter: PinFilter) => void;
	selectedId: string | null;
	editing: boolean;
	canEdit: boolean;
	onOpen: (pinId: string) => void;
	onClose: () => void;
	onEdit: () => void;
	onLeaveEdit: () => void;
	className?: string;
}) {
	const editRef = useRef<HTMLButtonElement>(null);
	const returnFocus = useRef(false);
	const clearDraft = useClearSessionDraft("update-pin");

	useEffect(() => {
		if (editing || !returnFocus.current) return;
		returnFocus.current = false;
		editRef.current?.focus();
	}, [editing]);

	function leaveEdit() {
		clearDraft();
		returnFocus.current = true;
		onLeaveEdit();
	}

	if (!selectedId) {
		return (
			<PinList
				read={read}
				plan={plan}
				rooms={rooms}
				filter={filter}
				onFilterChange={onFilterChange}
				onOpen={onOpen}
				{...(className === undefined ? {} : { className })}
			/>
		);
	}

	const panel = editing ? (
		<EditGate
			projectId={projectId}
			plan={plan}
			pinId={selectedId}
			rooms={rooms}
			pins={pins}
			onDone={leaveEdit}
			onGone={() => {
				clearDraft();
				onClose();
			}}
		/>
	) : (
		<PinDetail
			projectId={projectId}
			pinId={selectedId}
			names={(pin) => namesOf(pin, factLookup(pin, plan, rooms, pins))}
			canEdit={canEdit}
			editRef={editRef}
			onBack={onClose}
			onEdit={onEdit}
		/>
	);

	return <div className={className}>{panel}</div>;
}

function factLookup(
	pin: Pick<Pin, "disciplineId">,
	plan: Plan,
	rooms: readonly Room[],
	pins: PlanPins | undefined,
) {
	const discipline = pins?.catalog.find(({ id }) => id === pin.disciplineId);
	return {
		rooms: new Map(rooms.map(({ id, name }) => [id, name])),
		disciplineName: discipline?.name ?? "Disciplina",
		disciplineColor: discipline?.color ?? "var(--muted-foreground)",
		contractors: new Map(
			(pins?.contractors ?? []).map(({ id, name }) => [id, name]),
		),
		planName: plan.name,
	};
}

function EditGate({
	projectId,
	plan,
	pinId,
	rooms,
	pins,
	onDone,
	onGone,
}: {
	projectId: string;
	plan: Plan;
	pinId: string;
	rooms: readonly Room[];
	pins: PlanPins | undefined;
	onDone: () => void;
	onGone: () => void;
}) {
	const query = useQuery(pinQueryOptions(projectId, pinId));
	const state = firstLoadState(query);
	if (state !== "loading") {
		return (
			<LoadFailure
				state={state}
				title="Não foi possível abrir o pin"
				onRetry={() => void query.refetch()}
			/>
		);
	}
	if (!query.data || !pins) {
		return (
			<div role="status" aria-busy="true" aria-label="Carregando pin">
				<Skeleton className="h-40 w-full rounded-xl" />
			</div>
		);
	}
	return (
		<PinEdit
			projectId={projectId}
			planId={plan.id}
			pin={query.data}
			names={namesOf(query.data, factLookup(query.data, plan, rooms, pins))}
			rooms={rooms}
			contractors={pins.contractors}
			onDone={onDone}
			onGone={onGone}
		/>
	);
}
