import { cn } from "@/lib/utils";
import type { PlanUnit } from "./buildPlan";

const BLOCK =
	"grid h-[34px] min-w-0 place-items-center overflow-hidden rounded-lg px-1 md:h-[22px] md:rounded-[4px] md:px-0.5";

export function UnitCell({ unit, added }: { unit: PlanUnit; added: boolean }) {
	return (
		<span
			title={
				unit.conflict
					? "Regras em conflito"
					: (unit.typology ?? "Sem tipologia")
			}
			role="img"
			aria-label={`${unit.name}, ${unit.conflict ? "regras em conflito" : (unit.typology ?? "sem tipologia")}`}
			className={cn(
				BLOCK,
				"border font-mono text-[13px] font-medium md:text-[10px] md:font-normal",
				added ? "border-dashed border-primary" : "border-input",
				unit.conflict && "border-destructive",
			)}
		>
			{unit.name}
		</span>
	);
}

export function AreaCell({
	children,
	grow,
}: {
	children: string;
	grow?: boolean;
}) {
	return (
		<span
			title={children}
			className={cn(
				BLOCK,
				"truncate bg-muted text-xs text-muted-foreground md:text-[10px]",
				grow && "flex-1",
			)}
		>
			{children}
		</span>
	);
}
