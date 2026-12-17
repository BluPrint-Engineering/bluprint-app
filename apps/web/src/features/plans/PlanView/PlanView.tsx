import type { Discipline, LocationDetail, Plan } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { LayoutTemplate, Upload } from "lucide-react";
import { LoadFailure } from "@/components/LoadFailure";
import { StateBlock } from "@/components/StateBlock";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { disciplinesQueryOptions } from "@/features/structure/api/reads";
import { firstLoadState } from "@/lib/firstLoadState";
import { locationPlansQueryOptions } from "../api/plans";
import { type PlanChip, PlanChips } from "./PlanChips";
import { PlanImage } from "./PlanImage";
import { PlanUploadLink } from "./PlanUploadLink";

type PlanLocation = Pick<LocationDetail, "id" | "disciplines">;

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

export function PlanView({
	projectId,
	location,
	planId,
	canUpload,
	onSelect,
}: {
	projectId: string;
	location: PlanLocation;
	planId: string | undefined;
	canUpload: boolean;
	onSelect: (id: string) => void;
}) {
	const plans = useQuery(locationPlansQueryOptions(projectId, location.id));
	const disciplines = useQuery(disciplinesQueryOptions(projectId));
	const current =
		plans.data?.items.filter(({ supersededAt }) => supersededAt === null) ?? [];
	const selected = current.find(({ id }) => id === planId) ?? current[0];
	const catalog = disciplines.data?.items;
	const state = firstLoadState(plans);

	return (
		<>
			{plans.data && catalog && (
				<PlanChips
					chips={buildChips(catalog, current, location, canUpload)}
					selectedId={selected?.id}
					projectId={projectId}
					locationId={location.id}
					onSelect={onSelect}
				/>
			)}
			<div
				className={
					selected
						? "min-w-0 lg:col-span-2 lg:row-start-2"
						: "min-w-0 lg:col-span-3 lg:row-start-2"
				}
			>
				{plans.data ? (
					selected ? (
						<PlanImage
							key={selected.id}
							plan={selected}
							color={
								catalog?.find(({ id }) => id === selected.disciplineId)
									?.color ?? null
							}
						/>
					) : (
						<EmptyPlans
							projectId={projectId}
							locationId={location.id}
							canUpload={canUpload}
						/>
					)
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
			{selected && (
				<div
					aria-hidden="true"
					className="hidden lg:col-start-3 lg:row-start-2 lg:block"
				/>
			)}
		</>
	);
}
