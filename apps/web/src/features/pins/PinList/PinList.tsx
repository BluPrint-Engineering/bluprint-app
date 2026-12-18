import type { Plan, Room } from "@bluprint/shared";
import { MapPin } from "lucide-react";
import { type ReactNode, useId } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { PinCard } from "./PinCard";
import { pinColorOf } from "./pinColor";
import { type PinNames, pinDetails } from "./pinDetails";
import { type PinFilter, shownPins } from "./pinFilter";
import type { PlanPins, PlanPinsRead } from "./usePlanPins";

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
	plan: Plan,
	{ catalog, contractors }: PlanPins,
): PinNames {
	const onGeneral =
		catalog.find(({ id }) => id === plan.disciplineId)?.type === "general";
	return {
		rooms: new Map(rooms.map(({ id, name }) => [id, name])),
		disciplines: onGeneral
			? new Map(catalog.map(({ id, name }) => [id, name]))
			: undefined,
		contractors: new Map(contractors.map(({ id, name }) => [id, name])),
	};
}

function PinCards({
	projectId,
	shown,
	plan,
	rooms,
	pins,
	headingId,
	canComplete,
	onOpen,
}: {
	projectId: string;
	shown: PlanPins["items"];
	plan: Plan;
	rooms: readonly Room[];
	pins: PlanPins;
	headingId: string;
	canComplete: boolean;
	onOpen: (pinId: string) => void;
}) {
	const lookup = names(rooms, plan, pins);
	const colorOf = pinColorOf(pins.catalog);
	return (
		<ul aria-labelledby={headingId} className="grid gap-(--space-2)">
			{shown.map((pin) => (
				<PinCard
					key={pin.id}
					projectId={projectId}
					pin={pin}
					color={colorOf(pin.disciplineId)}
					details={pinDetails(pin, lookup)}
					canComplete={canComplete}
					onOpen={onOpen}
				/>
			))}
		</ul>
	);
}

export function PinList({
	projectId,
	read,
	plan,
	rooms,
	filter,
	canComplete,
	onFilterChange,
	onOpen,
	aboveList,
	className,
}: {
	projectId: string;
	read: PlanPinsRead;
	plan: Plan;
	rooms: readonly Room[];
	filter: PinFilter;
	canComplete: boolean;
	onFilterChange: (filter: PinFilter) => void;
	onOpen: (pinId: string) => void;
	aboveList?: ReactNode;
	className?: string;
}) {
	const headingId = useId();
	const items = read.data?.items ?? [];
	const shown = shownPins(items, filter);
	const pending = items.filter(({ status }) => status === "pending").length;

	function body() {
		if (!read.data) {
			return read.state === "loading" ? (
				<div role="status" aria-busy="true" aria-label="Carregando pins">
					<Skeleton className="h-24 w-full rounded-xl" />
				</div>
			) : (
				<LoadFailure
					state={read.state}
					title="Não foi possível carregar os pins"
					onRetry={read.retry}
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
			<PinCards
				projectId={projectId}
				shown={shown}
				plan={plan}
				rooms={rooms}
				pins={read.data}
				headingId={headingId}
				canComplete={canComplete}
				onOpen={onOpen}
			/>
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
				{read.data && (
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
			<div className="grid min-w-0 content-start gap-(--space-3)">
				{aboveList}
				{body()}
			</div>
		</section>
	);
}
