import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PlanUnit } from "../plan/buildPlan";

export interface CellProps {
	address: string;
	onPress: (address: string) => void;
	marked: boolean;
}

export const cellId = (address: string) => `cell-${address}`;

const BLOCK =
	"h-11 min-w-(--tap-min) cursor-pointer overflow-hidden rounded-md outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/35 disabled:pointer-events-none disabled:opacity-50 md:h-[26px] md:min-w-0 md:rounded-[5px]";

const MARKED =
	"border-primary bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground";

const nameOf = (label: string, marked: boolean) =>
	marked ? `${label}, marcado` : label;

export function UnitCell({
	unit,
	added,
	address,
	onPress,
	marked,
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
			aria-label={nameOf(
				`${unit.name}, ${unit.conflict ? "regras em conflito" : (unit.typology ?? "sem tipologia")}`,
				marked,
			)}
			onClick={() => onPress(address)}
			className={cn(
				BLOCK,
				"relative grid place-items-center border bg-card px-1 font-mono text-[13px] font-medium hover:bg-muted md:px-0.5 md:text-[11px] md:font-normal",
				added ? "border-dashed border-primary" : "border-input",
				marked && MARKED,
				unit.conflict && "border-destructive",
			)}
		>
			{unit.conflict && (
				<TriangleAlert
					className="absolute top-0.5 left-0.5 size-2.5 text-destructive md:top-px md:left-px md:size-2"
					aria-hidden="true"
				/>
			)}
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
	marked,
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
			aria-label={nameOf(`${name}, ${typology ?? "sem tipologia"}`, marked)}
			onClick={() => onPress(address)}
			className={cn(
				BLOCK,
				"block truncate bg-muted text-xs text-muted-foreground hover:text-foreground md:text-[11px]",
				shape === "tag" ? "max-w-full px-3 md:px-2" : "px-1 md:px-0.5",
				shape === "grow" && "flex-1",
				marked && MARKED,
			)}
		>
			{name}
		</button>
	);
}
