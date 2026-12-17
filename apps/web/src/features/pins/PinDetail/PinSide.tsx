import type { Pin, Plan, Room } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { Skeleton } from "@/components/ui/skeleton";
import { useClearSessionDraft } from "@/features/auth";
import { firstLoadState } from "@/lib/firstLoadState";
import { pinQueryOptions } from "../api/pins";
import { PinList } from "../PinList/PinList";
import type { PinFilter } from "../PinList/pinFilter";
import type { PlanPins, PlanPinsRead } from "../PinList/usePlanPins";
import { BackToPins, namesOf, PinDetail } from "./PinDetail";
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
				projectId={projectId}
				read={read}
				plan={plan}
				rooms={rooms}
				filter={filter}
				canComplete={canEdit}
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
			onBack={onClose}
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
	onBack,
	onGone,
}: {
	projectId: string;
	plan: Plan;
	pinId: string;
	rooms: readonly Room[];
	pins: PlanPins | undefined;
	onDone: () => void;
	onBack: () => void;
	onGone: () => void;
}) {
	const query = useQuery(pinQueryOptions(projectId, pinId));
	const state = firstLoadState(query);
	if (state !== "loading") {
		return (
			<EditWait onBack={onBack}>
				<LoadFailure
					state={state}
					title="Não foi possível abrir o pin"
					onRetry={() => void query.refetch()}
				/>
			</EditWait>
		);
	}
	if (!query.data || !pins) {
		return (
			<EditWait onBack={onBack}>
				<div role="status" aria-busy="true" aria-label="Carregando pin">
					<Skeleton className="h-40 w-full rounded-xl" />
				</div>
			</EditWait>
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

function EditWait({
	onBack,
	children,
}: {
	onBack: () => void;
	children: ReactNode;
}) {
	return (
		<div className="grid content-start gap-(--space-4)">
			<BackToPins onBack={onBack} />
			{children}
		</div>
	);
}
