import { ChevronDown } from "lucide-react";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { stackLabel } from "../../draft/floorRanges";
import type { RuleDraft, WizardDraft } from "../../draft/wizardDraftFormat";
import { ruleFieldId } from "../../draft/wizardDraftValidation";
import { SELECT } from "../fieldStyles";

const FINALS_HINT = "Preencha as faixas no passo 1 para escolher os finais.";
const MENU_ITEM = "min-h-(--tap-min) py-0 pr-10 pl-3 text-base";

function finalsSummary(
	rule: RuleDraft,
	numbering: WizardDraft["numbering"],
): string {
	if (rule.finals === "all") return "Todos os finais";
	if (rule.finals.length === 0) return "Nenhum final";
	const named = rule.finals.map((final) => stackLabel(final, numbering));
	const last = named.at(-1);
	return named.length === 1
		? (last ?? "")
		: `${named.slice(0, -1).join(", ")} e ${last}`;
}

export function FinalsMenu({
	rule,
	number,
	finals,
	numbering,
	invalid,
	describedBy,
	onChange,
}: {
	rule: RuleDraft;
	number: number;
	finals: number[];
	numbering: WizardDraft["numbering"];
	invalid: boolean;
	describedBy: string | undefined;
	onChange: (finals: RuleDraft["finals"]) => void;
}) {
	const toggle = (final: number) => {
		if (rule.finals === "all") return onChange([final]);
		onChange(
			rule.finals.includes(final)
				? rule.finals.filter((other) => other !== final)
				: [...rule.finals, final].sort((a, b) => a - b),
		);
	};
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button
					type="button"
					id={ruleFieldId(rule.key, "finals")}
					aria-label={`Finais da regra ${number}`}
					aria-invalid={invalid}
					aria-describedby={describedBy}
					className={`${SELECT} flex items-center justify-between gap-(--space-2) text-left aria-invalid:border-destructive`}
				>
					<span className="min-w-0 truncate">
						{finalsSummary(rule, numbering)}
					</span>
					<ChevronDown
						className="size-5 shrink-0 text-muted-foreground"
						aria-hidden="true"
					/>
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent aria-label={`Finais da regra ${number}`}>
				<DropdownMenuCheckboxItem
					className={MENU_ITEM}
					checked={rule.finals === "all"}
					onSelect={(event) => event.preventDefault()}
					onCheckedChange={(checked) => onChange(checked ? "all" : [])}
				>
					Todos os finais
				</DropdownMenuCheckboxItem>
				{finals.length === 0 && (
					<p className="px-3 py-2 text-sm text-pretty text-muted-foreground">
						{FINALS_HINT}
					</p>
				)}
				{finals.map((final) => (
					<DropdownMenuCheckboxItem
						key={final}
						className={MENU_ITEM}
						checked={rule.finals !== "all" && rule.finals.includes(final)}
						onSelect={(event) => event.preventDefault()}
						onCheckedChange={() => toggle(final)}
					>
						{stackLabel(final, numbering)}
					</DropdownMenuCheckboxItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
