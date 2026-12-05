import { Plus } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CatalogTypology } from "../../draft/typologyCatalog";
import type { Edit } from "../../draft/useWizardDraft";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import { withNewRule } from "../../draft/wizardDraftRules";
import { buildPlan } from "../../plan/buildPlan";
import { FOCUS_BLOCK } from "../useGoToField";
import { conflictText } from "./conflictText";
import { RuleCard } from "./RuleCard";

export const RULES_ID = "assignment-rules";

function ruleConflicts(
	draft: WizardDraft,
	catalog: readonly CatalogTypology[],
) {
	const plan = buildPlan(draft, (key) => key);
	return conflictText({
		conflicts: plan.conflicts,
		rules: draft.rules,
		typologyNames: Object.fromEntries(
			catalog.map((item) => [item.key, item.name]),
		),
		towerNames: Object.fromEntries(
			plan.towers.map((tower) => [tower.key, tower.name]),
		),
		numbering: draft.numbering,
		sayTower: !draft.extend && draft.towers.length > 1,
	});
}

export function AssignmentRules({
	draft,
	edit,
	desktop,
	catalog,
	unitTypes,
	unitsByRule,
}: {
	draft: WizardDraft;
	edit: Edit;
	desktop: boolean;
	catalog: readonly CatalogTypology[];
	unitTypes: readonly CatalogTypology[];
	unitsByRule: Readonly<Record<string, number>>;
}) {
	const conflicts = ruleConflicts(draft, catalog);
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
					<AlertTitle>{conflicts.title}</AlertTitle>
					<AlertDescription>
						{conflicts.lines.map((line) => (
							<p key={line}>{line}</p>
						))}
						<p>{conflicts.closing}</p>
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
						conflicts={conflicts?.cards[rule.key] ?? []}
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
