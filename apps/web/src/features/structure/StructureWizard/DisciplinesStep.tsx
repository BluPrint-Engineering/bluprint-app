import { AdjustmentList } from "./AdjustmentList";
import { DisciplineList } from "./DisciplineList";
import type { DisciplineDefaults } from "./disciplineAdjustments";

export function DisciplinesStep({
	disciplines,
}: {
	disciplines: readonly DisciplineDefaults[];
}) {
	return (
		<div className="grid gap-(--space-5)">
			<DisciplineList disciplines={disciplines} />
			<AdjustmentList />
			<p className="text-sm text-muted-foreground">
				Depois de criar, ligue ou desligue disciplinas em cada local ou em lote.
				A escolha de onde uma disciplina vale fica definida na criação. Cor e
				planta própria se ajustam na configuração.
			</p>
		</div>
	);
}
