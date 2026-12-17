import type { Contractor, Discipline, Plan, Room } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { useId } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { contractorsQueryOptions } from "@/features/contractors/api";
import { firstLoadState } from "@/lib/firstLoadState";
import { cn } from "@/lib/utils";
import { planPinsQueryOptions } from "../api/pins";
import { PinCard } from "./PinCard";
import { pinColorOf } from "./pinColor";
import { type PinNames, pinDetails } from "./pinDetails";
import { type PinFilter, shownPins } from "./pinFilter";

function EmptyPins({ title }: { title: string }) {
	return (
		<div
			role="status"
			className="grid justify-items-center gap-(--space-3) rounded-xl bg-card px-(--space-4) py-(--space-8) text-center shadow-(--ring-hairline)"
		>
			<span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
				<MapPin className="size-6" aria-hidden="true" />
			</span>
			<p className="text-base font-semibold">{title}</p>
		</div>
	);
}

function names(
	rooms: readonly Room[],
	catalog: readonly Discipline[] | undefined,
	plan: Plan,
	contractors: readonly Contractor[] | undefined,
): PinNames {
	const onGeneral =
		catalog?.find(({ id }) => id === plan.disciplineId)?.type === "general";
	return {
		rooms: new Map(rooms.map(({ id, name }) => [id, name])),
		disciplines: onGeneral
			? new Map(catalog?.map(({ id, name }) => [id, name]))
			: undefined,
		contractors:
			contractors && new Map(contractors.map(({ id, name }) => [id, name])),
	};
}

export function PinList({
	projectId,
	plan,
	rooms,
	catalog,
	filter,
	onFilterChange,
	className,
}: {
	projectId: string;
	plan: Plan;
	rooms: readonly Room[];
	catalog: readonly Discipline[] | undefined;
	filter: PinFilter;
	onFilterChange: (filter: PinFilter) => void;
	className?: string;
}) {
	const headingId = useId();
	const pins = useQuery(planPinsQueryOptions(projectId, plan.id));
	const contractors = useQuery(contractorsQueryOptions(projectId));
	const items = pins.data?.items ?? [];
	const shown = shownPins(items, filter);
	const pending = items.filter(({ status }) => status === "pending").length;
	const lookup = names(rooms, catalog, plan, contractors.data?.items);
	const colorOf = pinColorOf(catalog);

	function body() {
		if (!pins.data) {
			const state = firstLoadState(pins);
			return state === "loading" ? (
				<div role="status" aria-busy="true" aria-label="Carregando pins">
					<Skeleton className="h-24 w-full rounded-xl" />
				</div>
			) : (
				<LoadFailure
					state={state}
					title="Não foi possível carregar os pins"
					onRetry={() => void pins.refetch()}
				/>
			);
		}
		if (!shown.length) {
			return (
				<EmptyPins
					title={
						items.length ? "Nenhum pin pendente" : "Nenhum pin nesta planta"
					}
				/>
			);
		}
		return (
			<ul aria-labelledby={headingId} className="grid gap-(--space-2)">
				{shown.map((pin) => (
					<PinCard
						key={pin.id}
						pin={pin}
						color={colorOf(pin.disciplineId)}
						details={pinDetails(pin, lookup)}
					/>
				))}
			</ul>
		);
	}

	return (
		<section
			aria-labelledby={headingId}
			className={cn(
				"grid min-w-0 content-start gap-(--space-3) lg:grid-rows-subgrid",
				className,
			)}
		>
			<div className="flex min-h-(--tap-min) items-center justify-between gap-(--space-3)">
				<h2 id={headingId} className="text-lg font-semibold tracking-tight">
					Pins
				</h2>
				{pins.data && (
					<ToggleGroup
						type="single"
						aria-label="Mostrar"
						value={filter}
						onValueChange={(next) => {
							if (next === "pending" || next === "all") onFilterChange(next);
						}}
					>
						<ToggleGroupItem value="pending" className="px-3">
							Pendentes {pending}
						</ToggleGroupItem>
						<ToggleGroupItem value="all" className="px-3">
							Todos {items.length}
						</ToggleGroupItem>
					</ToggleGroup>
				)}
			</div>
			<div className="min-w-0">{body()}</div>
		</section>
	);
}
