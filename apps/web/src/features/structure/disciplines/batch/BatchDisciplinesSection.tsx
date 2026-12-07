import type { ComponentProps, Ref } from "react";
import { DisciplineChecklist } from "./DisciplineChecklist";

export function BatchDisciplinesSection({
	ref,
	...checklist
}: Omit<ComponentProps<typeof DisciplineChecklist>, "label"> & {
	ref: Ref<HTMLDivElement>;
}) {
	return (
		<div ref={ref} className="grid gap-(--space-3)">
			<span className="text-sm font-medium">Disciplinas</span>
			<DisciplineChecklist label="Disciplinas do lote" {...checklist} />
		</div>
	);
}
