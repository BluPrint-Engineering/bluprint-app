import { cn } from "@/lib/utils";
import { GROUND_FLOOR, type PlanTower } from "./buildPlan";
import { AreaCell, UnitCell } from "./PlanCells";
import type { PlanCommonArea } from "./planTypes";

export function CommonAreasRow({
	label,
	areas,
}: {
	label: string;
	areas: PlanCommonArea[];
}) {
	if (areas.length === 0) return null;
	return (
		<li className="flex min-w-0 items-start gap-1 md:gap-[3px]">
			<span className="sticky left-0 z-10 flex min-h-[34px] w-11 shrink-0 items-center bg-background text-[13px] leading-tight text-muted-foreground md:static md:min-h-[22px] md:w-10 md:bg-transparent md:text-[10px]">
				{label}
			</span>
			<span className="flex min-w-0 flex-1 flex-wrap gap-1 md:gap-[3px]">
				{areas.map((area) => (
					<span
						key={area.key}
						title={area.name}
						className="block h-[34px] max-w-full truncate rounded-lg bg-muted px-3 text-xs leading-[34px] text-muted-foreground md:h-[22px] md:rounded-[4px] md:text-[10px] md:leading-[22px]"
					>
						{area.name}
					</span>
				))}
			</span>
		</li>
	);
}

export function PlanFacade({ tower }: { tower: PlanTower }) {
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
				className="grid min-w-[calc(44px+var(--units)*52px+72px)] gap-1 md:min-w-0 md:gap-[3px]"
			>
				{floors.map((floor) => (
					<li
						key={floor.label}
						className="grid grid-cols-[44px_repeat(var(--units),minmax(48px,1fr))_72px] items-start gap-1 [content-visibility:auto] [contain-intrinsic-block-size:auto_34px] md:grid-cols-[40px_repeat(var(--units),minmax(0,1fr))_48px] md:gap-[3px] md:[contain-intrinsic-block-size:auto_22px]"
					>
						<span
							className={cn(
								"sticky left-0 z-10 bg-background text-[13px] leading-[34px] whitespace-nowrap text-muted-foreground md:static md:bg-transparent md:text-[10px] md:leading-[22px]",
								floor.label !== GROUND_FLOOR && "font-mono",
							)}
						>
							{floor.label}
						</span>
						{floor.units.map((unit) => (
							<UnitCell key={unit.name} unit={unit} added={floor.added} />
						))}
						{floor.units.length > 0 ? (
							<span className="col-start-[calc(var(--units)+2)] grid min-w-0 gap-1 md:gap-[3px]">
								{floor.areas.map((area) => (
									<AreaCell key={area.key}>{area.name}</AreaCell>
								))}
							</span>
						) : (
							<span className="col-[2/-1] flex min-w-0 gap-1 md:gap-[3px]">
								{floor.areas.map((area) => (
									<AreaCell key={area.key} grow>
										{area.name}
									</AreaCell>
								))}
							</span>
						)}
					</li>
				))}
				<CommonAreasRow label="Da torre" areas={tower.areas} />
			</ul>
		</div>
	);
}
