import { useMemo, useState } from "react";
import { TextLines } from "@/components/TextLines";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
	INCOMPLETE_RESERVE,
	type ReserveMode,
	reserveDetail,
	reserveLine,
} from "../../locations/reserveText";
import { plural } from "../../plural";
import type { DisciplineLocation } from "../draft/disciplineAdjustments";
import { type Plan, reserveUsed } from "../plan/buildPlan";
import { type CellActions, CommonAreasRow, PlanFacade } from "./PlanFacade";
import type { LocationChecks } from "./useLocationCheck";

export type ReserveBalance =
	| { state: "loading" }
	| { state: "unknown" }
	| { state: "ready"; reserved: number; remaining: number };

export interface PreviewMarks {
	marked: readonly string[] | undefined;
	start: () => void;
	toggle: (address: string) => void;
	clear: () => void;
	cancel: () => void;
}

export function usePreviewMarks(
	locations: readonly DisciplineLocation[],
): PreviewMarks {
	const [marked, setMarked] = useState<readonly string[]>();
	const present = useMemo(
		() => new Set(locations.map(({ address }) => address)),
		[locations],
	);
	if (marked?.some((address) => !present.has(address))) {
		setMarked(marked.filter((address) => present.has(address)));
	}
	return {
		marked,
		start: () => setMarked([]),
		toggle: (address) =>
			setMarked((current = []) =>
				current.includes(address)
					? current.filter((each) => each !== address)
					: [...current, address],
			),
		clear: () => setMarked((current) => current && []),
		cancel: () => setMarked(undefined),
	};
}

export function previewCells(
	checks: LocationChecks,
	marks: PreviewMarks,
): CellActions {
	const chosen = new Set(marks.marked);
	return {
		onPress: marks.marked ? marks.toggle : checks.open,
		marked: (address) => chosen.has(address),
		typologyName: checks.typologyName,
	};
}

export const markHint = (marked: readonly string[] | undefined) => {
	if (marked === undefined) return "Toque para conferir.";
	if (marked.length === 0) return "Toque para marcar.";
	return plural(marked.length, "marcado", "marcados");
};

const RESERVE_BOX =
	"grid gap-(--space-1) rounded-lg bg-muted px-(--space-4) py-(--space-3) text-sm text-pretty";

export function ReserveBox({
	plan,
	balance,
	mode,
}: {
	plan: Plan;
	balance: ReserveBalance;
	mode: ReserveMode;
}) {
	if (balance.state === "loading") {
		return <Skeleton aria-hidden className="h-16 w-full rounded-lg" />;
	}
	if (balance.state === "unknown") return null;
	if (!plan.complete) {
		return (
			<p className={`${RESERVE_BOX} text-muted-foreground`}>
				{INCOMPLETE_RESERVE}
			</p>
		);
	}
	const detail = reserveDetail(plan.spend);
	return (
		<div className={RESERVE_BOX}>
			<span className="font-semibold">
				<TextLines>
					{reserveLine(
						reserveUsed(plan.spend),
						balance.reserved,
						balance.remaining,
						mode,
					)}
				</TextLines>
			</span>
			{detail && <span className="text-muted-foreground">{detail}</span>}
		</div>
	);
}

export function PreviewSummary({
	plan,
	heading,
}: {
	plan: Plan;
	heading?: string | undefined;
}) {
	const { floors, units: unitCount, commonAreas } = plan.counts;
	const towers = plan.towers.length;
	const perType = [
		...plan.typologyCounts.map(({ name, units: count }) => `${name}: ${count}`),
		...(plan.untyped > 0 ? [`Sem tipologia: ${plan.untyped}`] : []),
	];
	return (
		<div className="grid gap-(--space-1)">
			<span className="font-semibold">
				{heading ??
					[
						plural(towers, "torre", "torres"),
						plural(floors, "andar", "andares"),
						plural(unitCount, "unidade", "unidades"),
					].join(" · ")}
			</span>
			<span className="text-sm text-muted-foreground">
				{[plural(commonAreas, "área comum", "áreas comuns"), ...perType].join(
					" · ",
				)}
			</span>
		</div>
	);
}

export function UntypedAlert({ plan }: { plan: Plan }) {
	if (plan.untyped === 0) return null;
	return (
		<Alert>
			<AlertDescription>
				{plan.untyped === 1
					? "1 unidade fica sem tipologia.\nOs cômodos dela se cadastram nela."
					: `${plan.untyped} unidades ficam sem tipologia.\nOs cômodos delas se cadastram em cada uma.`}
			</AlertDescription>
		</Alert>
	);
}

export function PreviewTowers({
	plan,
	extending,
	cells,
}: {
	plan: Plan;
	extending: boolean;
	cells: CellActions;
}) {
	const single = !extending && plan.towers.length === 1;
	return (
		<div className="grid content-start gap-(--space-4)">
			{plan.towers.map((tower) => (
				<div key={tower.key} className="grid min-w-0 gap-(--space-2)">
					<span className="text-sm font-semibold">
						{single ? "Torre única" : tower.name}
					</span>
					<PlanFacade tower={tower} cells={cells} />
				</div>
			))}
			{plan.projectAreas.length > 0 && (
				<ul aria-label="Áreas comuns da obra">
					<CommonAreasRow
						label="Da obra"
						areas={plan.projectAreas}
						cells={cells}
					/>
				</ul>
			)}
		</div>
	);
}
