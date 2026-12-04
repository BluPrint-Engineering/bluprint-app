import { cn } from "@/lib/utils";
import type { PlanUnit } from "./buildPlan";

export interface CellProps {
	address: string;
	onPress: (address: string) => void;
	marked: boolean;
}

export const cellId = (address: string) => `cell-${address}`;

const BLOCK =
	"h-11 min-w-(--tap-min) cursor-pointer overflow-hidden rounded-md outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/35 disabled:pointer-events-none disabled:opacity-50 md:h-[26px] md:min-w-0 md:rounded-[5px]";

export function UnitCell({
	unit,
	added,
	address,
	onPress,
}: { unit: PlanUnit; added: boolean } & CellProps) {
	return (
		<button
			type="button"
			id={cellId(address)}
			title={
				unit.conflict
					? "Regras em conflito"
					: (unit.typology ?? "Sem tipologia")
			}
			aria-label={`${unit.name}, ${unit.conflict ? "regras em conflito" : (unit.typology ?? "sem tipologia")}`}
			onClick={() => onPress(address)}
			className={cn(
				BLOCK,
				"grid place-items-center border bg-card px-1 font-mono text-[13px] font-medium hover:bg-muted md:px-0.5 md:text-[11px] md:font-normal",
				added ? "border-dashed border-primary" : "border-input",
				unit.conflict && "border-destructive",
			)}
		>
			{unit.name}
		</button>
	);
}

export function AreaCell({
	name,
	typology,
	shape = "column",
	address,
	onPress,
}: {
	name: string;
	typology: string | undefined;
	shape?: "column" | "grow" | "tag";
} & CellProps) {
	return (
		<button
			type="button"
			id={cellId(address)}
			title={name}
			aria-label={`${name}, ${typology ?? "sem tipologia"}`}
			onClick={() => onPress(address)}
			className={cn(
				BLOCK,
				"block truncate bg-muted text-xs text-muted-foreground hover:text-foreground md:text-[11px]",
				shape === "tag" ? "max-w-full px-3 md:px-2" : "px-1 md:px-0.5",
				shape === "grow" && "flex-1",
			)}
		>
			{name}
		</button>
	);
}
