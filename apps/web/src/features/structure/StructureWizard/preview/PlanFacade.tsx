import { cn } from "@/lib/utils";
import type { PlanTower } from "../plan/buildPlan";
import { GROUND_FLOOR } from "../plan/planNames";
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

	const floors = [...tower.floors].reverse();
	const widest = Math.max(1, ...floors.map((floor) => floor.units.length));

	return (
		<div className="min-w-0 overflow-x-auto overscroll-x-contain md:overflow-visible">
			<ul
				aria-label={`Fachada da ${tower.name}`}
				style={{ "--units": widest } as React.CSSProperties}
				className="grid min-w-[calc(44px+var(--units)*(52px+4px)+76px+4px)] gap-1 md:min-w-0 md:gap-[3px]"
			>
				{floors.map((floor) => (
					<li
						key={floor.label}
						className="grid grid-cols-[44px_repeat(var(--units),minmax(52px,1fr))_76px] items-start gap-1 [content-visibility:auto] [contain-intrinsic-block-size:auto_44px] md:grid-cols-[40px_repeat(var(--units),minmax(0,1fr))_52px] md:gap-[3px] md:[contain-intrinsic-block-size:auto_26px]"
					>
						<span
							className={cn(
								"sticky left-0 z-10 bg-background text-[13px] leading-11 whitespace-nowrap text-muted-foreground md:static md:bg-transparent md:text-[10px] md:leading-[26px]",
								floor.label !== GROUND_FLOOR && "font-mono",
							)}
						>
							{floor.label}
						</span>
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
						{floor.units.length > 0 ? (
							<span className="col-start-[calc(var(--units)+2)] grid min-w-0 gap-1 md:gap-[3px]">
								{floor.areas.map((area) => (
									<AreaCell
										key={area.key}
										name={area.name}
										typology={cells.typologyName(area.typologyKey)}
										address={area.key}
										onPress={cells.onPress}
										marked={cells.marked(area.key)}
									/>
								))}
							</span>
						) : (
							<span className="col-[2/-1] flex min-w-0 flex-wrap gap-1 md:gap-[3px]">
								{floor.areas.map((area) => (
									<AreaCell
										key={area.key}
										shape="grow"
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
		</div>
	);
}
