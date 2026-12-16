import type { StructureTower } from "@bluprint/shared";
import { useFacadeColumns } from "@/components/facadeColumns";
import { cn } from "@/lib/utils";
import { floorLabel, isNumberedFloor } from "@/utils/floorLabel";
import { GroupToggle, UnitBox } from "./PickerCells";
import {
	floorUnitIds,
	markOf,
	stackCount,
	stackLabel,
	stackUnitIds,
	toggleIds,
} from "./selection";

export function TowerPicker({
	tower,
	selected,
	onChange,
}: {
	tower: StructureTower;
	selected: ReadonlySet<string>;
	onChange: (next: Set<string>) => void;
}) {
	const floors = [...tower.floors].reverse();
	const widest = Math.max(1, stackCount(tower));
	const longest = Math.max(
		1,
		...floors.flatMap((floor) => floor.units.map((unit) => unit.name.length)),
	);
	const { ref, columns } = useFacadeColumns(widest, longest);
	const stacked = Math.ceil(widest / columns) > 1;
	const toggle = (ids: string[]) => onChange(toggleIds(selected, ids));
	const grid =
		"grid min-w-0 grid-cols-[repeat(var(--columns),minmax(0,132px))] gap-(--gap)";

	return (
		<fieldset
			ref={ref}
			style={{ "--columns": columns } as React.CSSProperties}
			className="m-0 grid min-w-0 gap-(--gap) border-0 p-0 [--char:8.4px] [--gap:6px] [--label:76px] [--min-cell:44px] [--pad:36px] md:[--label:88px] md:[--pad:40px]"
		>
			<legend className="sr-only">Fachada da {tower.name}</legend>
			<div
				className={cn(
					"grid grid-cols-[var(--label)_minmax(0,1fr)] items-start gap-(--gap)",
					stacked && "border-b border-border pb-(--gap)",
				)}
			>
				<span className="flex min-h-(--tap-min) items-center text-xs text-muted-foreground">
					Finais
				</span>
				<div className={grid}>
					{Array.from({ length: stackCount(tower) }, (_, position) => {
						const ids = stackUnitIds(tower, position);
						const text = stackLabel(tower, position);
						return (
							<GroupToggle
								key={ids.join()}
								label={`Final ${text}, todos os andares`}
								text={text}
								mark={markOf(ids, selected)}
								mono
								onToggle={() => toggle(ids)}
							/>
						);
					})}
				</div>
			</div>
			{floors.map((floor) => {
				const ids = floorUnitIds(floor);
				const short = floorLabel(floor.name);
				return (
					<div
						key={floor.id}
						className={cn(
							"grid grid-cols-[var(--label)_minmax(0,1fr)] items-start gap-(--gap)",
							stacked &&
								"not-last:border-b not-last:border-border not-last:pb-(--gap)",
						)}
					>
						{ids.length > 0 ? (
							<GroupToggle
								label={`${floor.name}, todas as unidades`}
								text={short}
								mark={markOf(ids, selected)}
								mono={isNumberedFloor(short)}
								onToggle={() => toggle(ids)}
								className="justify-start text-left"
							/>
						) : (
							<span className="flex min-h-(--tap-min) items-center text-xs font-semibold text-muted-foreground md:text-sm">
								{short}
							</span>
						)}
						<div className={grid}>
							{floor.units.map((unit) => (
								<UnitBox
									key={unit.id}
									name={unit.name}
									marked={selected.has(unit.id)}
									onToggle={() => toggle([unit.id])}
								/>
							))}
						</div>
					</div>
				);
			})}
		</fieldset>
	);
}
