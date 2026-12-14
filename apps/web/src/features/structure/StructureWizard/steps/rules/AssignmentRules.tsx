import { CircleAlert, Plus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TowerConflict } from "../../draft/assignmentRules";
import type { CatalogTypology } from "../../draft/typologyCatalog";
import type { Edit } from "../../draft/useWizardDraft";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import { withNewRule } from "../../draft/wizardDraftRules";
import { FOCUS_BLOCK } from "../useGoToField";
import { conflictText } from "./conflictText";
import { RuleCard } from "./RuleCard";

export const RULES_ID = "assignment-rules";

export function AssignmentRules({
	draft,
	edit,
	desktop,
	unitTypes,
	unitsByRule,
	conflicts: found,
	previewShown,
	onShowPreview,
}: {
	draft: WizardDraft;
	edit: Edit;
	desktop: boolean;
	unitTypes: readonly CatalogTypology[];
	unitsByRule: Readonly<Record<string, number>>;
	conflicts: TowerConflict[];
	previewShown: boolean;
	onShowPreview: () => void;
}) {
	const conflicts = conflictText({ conflicts: found, rules: draft.rules });
	return (
		<div
			id={RULES_ID}
			tabIndex={-1}
			className={cn("grid gap-(--space-3)", FOCUS_BLOCK)}
		>
			<div className="grid gap-(--space-1)">
				<span className="font-medium">Onde se aplica</span>
				<p className="text-sm text-pretty text-muted-foreground">
					Cada regra dá uma tipologia às unidades dos finais e andares
					escolhidos. Final que a torre não tem fica de fora, sem erro.
				</p>
			</div>
			{conflicts && (
				<Alert variant="destructive" role="status">
					<CircleAlert aria-hidden="true" />
					<AlertDescription>
						{conflicts.lines.map((line) => (
							<span key={line} className="block">
								{line}
							</span>
						))}
						<span className="block">
							{conflicts.closing}{" "}
							{previewShown ? (
								<button
									type="button"
									className="relative underline underline-offset-3 after:absolute after:-inset-y-3 after:inset-x-0 hover:text-foreground"
									onClick={onShowPreview}
								>
									Ver na prévia
								</button>
							) : (
								"Reduza andares, unidades ou áreas comuns para ver a prévia."
							)}
						</span>
					</AlertDescription>
				</Alert>
			)}
			<div
				className={cn(
					"grid gap-(--space-3)",
					desktop && "grid-cols-[repeat(auto-fit,minmax(280px,1fr))]",
				)}
			>
				{draft.rules.map((rule, index) => (
					<RuleCard
						key={rule.key}
						rule={rule}
						number={index + 1}
						draft={draft}
						unitTypes={unitTypes}
						units={unitsByRule[rule.key] ?? 0}
						conflict={conflicts?.cards[rule.key]}
						edit={edit}
					/>
				))}
			</div>
			<Button
				type="button"
				variant="ghost"
				className="justify-self-start text-primary"
				disabled={unitTypes.length === 0}
				onClick={() => {
					const first = unitTypes[0];
					if (first) edit((current) => withNewRule(current, first.key));
				}}
			>
				<Plus className="size-5" aria-hidden="true" />
				Regra
			</Button>
			<span className="text-sm text-pretty text-muted-foreground">
				Unidade sem regra fica sem tipologia, e os cômodos dela se cadastram
				nela.
			</span>
		</div>
	);
}
