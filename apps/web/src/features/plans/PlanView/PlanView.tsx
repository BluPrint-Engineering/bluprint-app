import type {
	Discipline,
	ListedPlan,
	LocationDetail,
	Plan,
} from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { LayoutTemplate, Upload } from "lucide-react";
import { useEffect, useLayoutEffect, useState } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { StateBlock } from "@/components/StateBlock";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
	currentPlans,
	type MoveFlow,
	moveTargetsOf,
	type PinFilter,
	PinMoveProvider,
	previousRevisionsOf,
	useMoveFlow,
} from "@/features/pins";
import { disciplinesQueryOptions } from "@/features/structure/api/reads";
import { refetchUnlessJustRead } from "@/lib/api";
import { firstLoadState } from "@/lib/firstLoadState";
import { locationPlansQueryOptions } from "../api/plans";
import { type PlanChip, PlanChips } from "./PlanChips";
import { PlanUploadLink } from "./PlanUploadLink";
import { PlanWithPins } from "./PlanWithPins";
import { shownPlan } from "./shownPlan";

type PlanLocation = Pick<LocationDetail, "id" | "disciplines" | "rooms">;

function buildChips(
	catalog: Discipline[],
	current: Plan[],
	location: PlanLocation,
	canUpload: boolean,
) {
	const plans = new Map(current.map((plan) => [plan.disciplineId, plan]));
	const applied = new Set(
		location.disciplines.filter(({ applies }) => applies).map(({ id }) => id),
	);
	return catalog.flatMap((discipline): PlanChip[] => {
		const plan = plans.get(discipline.id);
		if (plan) return [{ kind: "current", discipline, plan }];
		if (
			canUpload &&
			discipline.hasOwnPlan &&
			(discipline.type === "general" || applied.has(discipline.id))
		) {
			return [{ kind: "missing", discipline }];
		}
		return [];
	});
}

function EmptyPlans({
	projectId,
	locationId,
	canUpload,
}: {
	projectId: string;
	locationId: string;
	canUpload: boolean;
}) {
	return (
		<StateBlock icon={LayoutTemplate} title="Nenhuma planta neste local">
			{canUpload && (
				<Button asChild size="lg">
					<PlanUploadLink projectId={projectId} locationId={locationId}>
						<Upload aria-hidden="true" />
						Subir planta
					</PlanUploadLink>
				</Button>
			)}
		</StateBlock>
	);
}

function useShownPlan(
	move: MoveFlow,
	all: ListedPlan[],
	fromRoute: ListedPlan | undefined,
) {
	const { moving, landedOn, release, lose } = move;
	const lost = moving !== null && !all.some(({ id }) => id === moving.to.id);
	useEffect(() => {
		if (landedOn && fromRoute?.id === landedOn.id) release();
	}, [landedOn, fromRoute?.id, release]);
	// A layout effect ends the move before the screen paints, so no tap on the other plan drawn in its place reaches move.place
	useLayoutEffect(() => {
		if (lost) lose();
	}, [lost, lose]);
	const target = moving?.to ?? landedOn;
	return (target && all.find(({ id }) => id === target.id)) ?? fromRoute;
}

export function PlanView({
	projectId,
	location,
	planId,
	canEdit,
	onSelect,
}: {
	projectId: string;
	location: PlanLocation;
	planId: string | undefined;
	canEdit: boolean;
	onSelect: (id: string) => void;
}) {
	const plans = useQuery({
		...locationPlansQueryOptions(projectId, location.id),
		refetchOnMount: refetchUnlessJustRead,
	});
	const disciplines = useQuery({
		...disciplinesQueryOptions(projectId),
		refetchOnMount: refetchUnlessJustRead,
	});
	const all = plans.data?.items ?? [];
	const current = currentPlans(all);
	const move = useMoveFlow(projectId, (to) => onSelect(to.id));
	const fromRoute = shownPlan(current, planId);
	const selected = useShownPlan(move, all, fromRoute);
	const catalog = disciplines.data?.items;
	const moveOptions = {
		targetsOf: (pin: Parameters<typeof moveTargetsOf>[0]) =>
			moveTargetsOf(pin, all, catalog ?? []),
		start: move.start,
	};
	const state = firstLoadState(plans);
	const [pinFilter, setPinFilter] = useState<PinFilter>("pending");

	return (
		<PinMoveProvider value={moveOptions}>
			{plans.data && catalog && (
				<PlanChips
					chips={buildChips(catalog, current, location, canEdit)}
					selectedId={selected?.id}
					projectId={projectId}
					locationId={location.id}
					onSelect={(id) => {
						move.cancel();
						onSelect(id);
					}}
				/>
			)}
			{plans.data && selected ? (
				<PlanWithPins
					key={selected.id}
					projectId={projectId}
					plan={selected}
					location={location}
					canEdit={canEdit}
					planColor={
						catalog?.find(({ id }) => id === selected.disciplineId)?.color ??
						null
					}
					filter={pinFilter}
					onFilterChange={setPinFilter}
					revisions={previousRevisionsOf(selected, all)}
					move={move}
				/>
			) : (
				<div className="min-w-0 lg:col-span-3 lg:row-start-2">
					{plans.data ? (
						<EmptyPlans
							projectId={projectId}
							locationId={location.id}
							canUpload={canEdit}
						/>
					) : state === "loading" ? (
						<div role="status" aria-busy="true" aria-label="Carregando plantas">
							<Skeleton className="h-48 w-full max-w-2xl" />
						</div>
					) : (
						<LoadFailure
							state={state}
							title="Não foi possível carregar as plantas"
							onRetry={() => void plans.refetch()}
						/>
					)}
				</div>
			)}
		</PinMoveProvider>
	);
}
