import { CircleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AdjustmentList } from "./AdjustmentList";
import { type CatalogLoad, DisciplineList } from "./DisciplineList";
import type { DisciplineDefaults } from "./disciplineAdjustments";
import type { Edit } from "./useWizardDraft";
import type { DraftErrors, WizardDraft } from "./wizardDraft";
import { DISCIPLINE_LIMIT_ID } from "./wizardDraftValidation";

export function DisciplinesStep({
	draft,
	errors,
	edit,
	disciplines,
	catalog,
}: {
	draft: WizardDraft;
	errors: DraftErrors;
	edit: Edit;
	disciplines: readonly DisciplineDefaults[];
	catalog: CatalogLoad;
}) {
	const limit = errors[DISCIPLINE_LIMIT_ID];
	return (
		<div className="grid gap-(--space-5)">
			{limit && (
				<Alert
					variant="destructive"
					id={DISCIPLINE_LIMIT_ID}
					tabIndex={-1}
					className="scroll-mt-6 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					<CircleAlert aria-hidden="true" />
					<AlertDescription>{limit}</AlertDescription>
				</Alert>
			)}
			<DisciplineList
				draft={draft}
				errors={errors}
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
