import type { Discipline, Plan } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { PlanUploadLink } from "./PlanUploadLink";

export type PlanChip =
	| { kind: "current"; discipline: Discipline; plan: Plan }
	| { kind: "missing"; discipline: Discipline };

const CHIP =
	"inline-flex min-h-(--tap-min) shrink-0 items-center gap-2 rounded-full border border-input bg-background px-4 text-sm font-medium whitespace-nowrap hover:bg-muted focus-visible:shadow-(--shadow-focus) focus-visible:outline-none";

export function DisciplineDot({ color }: { color: string | null }) {
	return (
		<span
			aria-hidden="true"
			className="size-2.5 shrink-0 rounded-full bg-muted-foreground"
			style={color ? { backgroundColor: color } : undefined}
		/>
	);
}

export function PlanChips({
	chips,
	selectedId,
	projectId,
	locationId,
	onSelect,
}: {
	chips: PlanChip[];
	selectedId: string | undefined;
	projectId: string;
	locationId: string;
	onSelect: (id: string) => void;
}) {
	if (!chips.length) return null;
	return (
		<fieldset className="-mx-(--page-pad) flex min-w-0 gap-2 overflow-x-auto px-(--page-pad) py-1 md:mx-0 md:px-1 lg:col-start-1 lg:row-start-1">
			<legend className="sr-only">Plantas do local</legend>
			{chips.map(({ discipline, ...chip }) =>
				chip.kind === "current" ? (
					<button
						key={discipline.id}
						type="button"
						className={`${CHIP} aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground`}
						aria-pressed={selectedId === chip.plan.id}
						aria-label={`${discipline.name} ${chip.plan.pendingPins} ${chip.plan.pendingPins === 1 ? "pendente" : "pendentes"}`}
						onClick={() => onSelect(chip.plan.id)}
					>
						<DisciplineDot color={discipline.color} />
						{discipline.name}
						<span className="text-muted-foreground tabular-nums">
							{chip.plan.pendingPins}
						</span>
					</button>
				) : (
					<PlanUploadLink
						key={discipline.id}
						projectId={projectId}
						locationId={locationId}
						disciplineId={discipline.id}
						className={`${CHIP} border-dashed text-muted-foreground`}
						aria-label={`Subir planta: ${discipline.name}`}
					>
						<Plus className="size-4" aria-hidden="true" />
						{discipline.name}
					</PlanUploadLink>
				),
			)}
		</fieldset>
	);
}
