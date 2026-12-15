import { cn } from "@/lib/utils";
import { useFacadeColumns } from "../../locations/facadeColumns";
import { isNumberedFloor } from "../../locations/floorLabel";
import type { PlanTower } from "../plan/buildPlan";
import type { PlanCommonArea } from "../plan/planTypes";
import { AreaCell, UnitCell } from "./PlanCells";

export interface CellActions {
	onPress: (address: string) => void;
	marked: (address: string) => boolean;
	typologyName: (key: string | null) => string | undefined;
}

export function CommonAreasRow({
	label,
	areas,
	cells,
}: {
	label: string;
	areas: PlanCommonArea[];
	cells: CellActions;
}) {
	if (areas.length === 0) return null;
	return (
		<li className="flex min-w-0 items-start gap-1 md:gap-[3px]">
			<span className="sticky left-0 z-10 flex min-h-11 w-11 shrink-0 items-center bg-background text-[13px] leading-tight text-muted-foreground md:static md:min-h-[26px] md:w-10 md:bg-transparent md:text-[10px]">
				{label}
			</span>
			<span className="flex min-w-0 flex-1 flex-wrap gap-1 md:gap-[3px]">
				{areas.map((area) => (
					<AreaCell
						key={area.key}
						shape="tag"
						name={area.name}
						typology={cells.typologyName(area.typologyKey)}
						address={area.key}
						onPress={cells.onPress}
						marked={cells.marked(area.key)}
					/>
				))}
			</span>
		</li>
	);
}

export function PlanFacade({
	tower,
	cells,
}: {
	tower: PlanTower;
	cells: CellActions;
}) {
	if (tower.state !== "valid") {
		return (
			<p className="text-sm text-pretty text-muted-foreground">
				{tower.state === "blank"
					? "Preencha as faixas para ver os andares."
					: "Complete as faixas desta torre para ver os andares."}
			</p>
		);
	}

	return <TowerFloors tower={tower} cells={cells} />;
}

function TowerFloors({
	tower,
	cells,
}: {
	tower: PlanTower;
	cells: CellActions;
}) {
	const floors = [...tower.floors].reverse();
	const widest = Math.max(1, ...floors.map((floor) => floor.units.length));
	const longest = Math.max(
		1,
		...floors.flatMap((floor) => floor.units.map((unit) => unit.name.length)),
	);
	const { ref, columns } = useFacadeColumns(widest, longest);
	const stacked = Math.ceil(widest / columns) > 1;

	return (
		<ul
			ref={ref}
			aria-label={`Fachada da ${tower.name}`}
			style={{ "--columns": columns } as React.CSSProperties}
			className={cn(
				"grid min-w-0 gap-(--gap) [--char:8px] [--gap:4px] [--label:68px] [--min-cell:44px] [--pad:10px] md:[--char:7px] md:[--gap:3px] md:[--label:40px] md:[--min-cell:28px] md:[--pad:6px]",
				tower.basements > 0 && "md:[--label:56px]",
			)}
		>
			{floors.map((floor, at) => (
				<li
					key={floor.label}
					data-tour={at === 0 ? "facade" : undefined}
					className={cn(
						"grid grid-cols-[var(--label)_minmax(0,1fr)] items-start gap-x-(--gap) gap-y-(--gap) [content-visibility:auto] [contain-intrinsic-block-size:auto_44px] md:[contain-intrinsic-block-size:auto_26px]",
						at === 0 && "scroll-mt-16",
						stacked &&
							"not-last:border-b not-last:border-border not-last:pb-(--gap)",
					)}
				>
					<span
						className={cn(
							"line-clamp-2 min-h-11 min-w-0 content-center text-xs leading-tight break-words text-muted-foreground md:min-h-[26px] md:text-[10px]",
							isNumberedFloor(floor.label) && "font-mono",
						)}
					>
						{floor.label}
					</span>
					{floor.units.length > 0 && (
						<span className="grid min-w-0 grid-cols-[repeat(var(--columns),minmax(0,1fr))] gap-(--gap)">
							{floor.units.map((unit) => (
								<UnitCell
									key={unit.name}
									unit={unit}
									added={floor.added}
									address={unit.key}
									onPress={cells.onPress}
									marked={cells.marked(unit.key)}
								/>
							))}
						</span>
					)}
					{floor.areas.length > 0 && (
						<span className="col-start-2 flex min-w-0 flex-wrap gap-(--gap)">
							{floor.areas.map((area) => (
								<AreaCell
									key={area.key}
									shape={floor.units.length > 0 ? "tag" : "grow"}
									name={area.name}
									typology={cells.typologyName(area.typologyKey)}
									address={area.key}
									onPress={cells.onPress}
									marked={cells.marked(area.key)}
								/>
							))}
						</span>
					)}
				</li>
			))}
			<CommonAreasRow label="Da torre" areas={tower.areas} cells={cells} />
		</ul>
	);
}
