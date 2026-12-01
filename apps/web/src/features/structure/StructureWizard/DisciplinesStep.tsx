import { AdjustmentList } from "./AdjustmentList";
import { type CatalogLoad, DisciplineList } from "./DisciplineList";
import type { DisciplineDefaults } from "./disciplineAdjustments";
import type { Edit } from "./useWizardDraft";
import type { WizardDraft } from "./wizardDraft";

export function DisciplinesStep({
	draft,
	edit,
	disciplines,
	catalog,
}: {
	draft: WizardDraft;
	edit: Edit;
	disciplines: readonly DisciplineDefaults[];
	catalog: CatalogLoad;
}) {
	return (
		<div className="grid gap-(--space-5)">
			<DisciplineList
				draft={draft}
				edit={edit}
				disciplines={disciplines}
				catalog={catalog}
			/>
			<AdjustmentList
				draft={draft}
				edit={edit}
				disciplines={disciplines}
				catalog={catalog}
			/>
			<p className="text-sm text-muted-foreground">
				Depois de criar, ligue ou desligue disciplinas em cada local ou em lote.
				A escolha de onde uma disciplina vale fica definida na criação. Cor e
				planta própria se ajustam na configuração.
			</p>
		</div>
	);
}
