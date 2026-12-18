import { CircleAlert } from "lucide-react";
import { TextLines } from "@/components/TextLines";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import type { Edit } from "../draft/useWizardDraft";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import type { DraftErrors } from "../draft/wizardDraftValidation";
import { DISCIPLINE_ALERT_ID } from "../draft/wizardDraftValidation";
import { AdjustmentList } from "./AdjustmentList";
import { type CatalogLoad, DisciplineList } from "./DisciplineList";
import { FOCUS_BLOCK } from "./fieldStyles";

const AFTER_CREATE_NOTE =
	"Depois de criar, ligue ou desligue disciplinas em cada local ou em lote.\nA escolha de onde uma disciplina vale fica definida na criação.\nCor e planta própria se ajustam na configuração.";

export const DISCIPLINES_ID = "wizard-disciplines";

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
	const extending = draft.extend !== undefined;
	const alert = errors[DISCIPLINE_ALERT_ID];
	return (
		<div
			id={DISCIPLINES_ID}
			tabIndex={-1}
			className={cn("grid gap-(--space-5)", FOCUS_BLOCK)}
		>
			{alert && (
				<Alert
					variant="destructive"
					id={DISCIPLINE_ALERT_ID}
					tabIndex={-1}
					className="scroll-mt-6 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					<CircleAlert aria-hidden="true" />
					<AlertDescription>{alert}</AlertDescription>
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
			{extending && (
				<p className="text-sm text-muted-foreground">
					<TextLines>{AFTER_CREATE_NOTE}</TextLines>
				</p>
			)}
		</div>
	);
}
