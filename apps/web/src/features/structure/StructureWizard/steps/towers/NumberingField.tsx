import { useEffect, useRef, useState } from "react";
import { FieldDescription, FieldError } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import type { Edit } from "../../draft/useWizardDraft";
import { withNumbering } from "../../draft/wizardDraftEdits";
import type { WizardDraft } from "../../draft/wizardDraftFormat";

export function NumberingField({
	draft,
	edit,
	desktop,
}: {
	draft: WizardDraft;
	edit: Edit;
	desktop: boolean;
}) {
	const [refusal, setRefusal] = useState<{ message: string }>();
	const error = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (refusal) error.current?.scrollIntoView?.({ block: "nearest" });
	}, [refusal]);

	function changeNumbering(next: WizardDraft["numbering"]) {
		const change = withNumbering(draft, next);
		setRefusal(change.refusal ? { message: change.refusal } : undefined);
		const { draft: changed } = change;
		if (changed) edit(() => changed);
	}

	return (
		<div className="grid gap-(--space-2)">
			<span className="font-medium" id="numbering-label">
				Numeração das unidades
			</span>
			<ToggleGroup
				type="single"
				aria-labelledby="numbering-label"
				aria-describedby={refusal ? "numbering-error" : undefined}
				value={draft.numbering}
				onValueChange={(next) => {
					if (next === "digits" || next === "letters") changeNumbering(next);
				}}
				className={cn(!desktop && "w-full")}
			>
				<ToggleGroupItem value="digits" className={cn(!desktop && "flex-1")}>
					101, 102
				</ToggleGroupItem>
				<ToggleGroupItem value="letters" className={cn(!desktop && "flex-1")}>
					1A, 1B
				</ToggleGroupItem>
			</ToggleGroup>
			{refusal && (
				<FieldError
					ref={error}
					id="numbering-error"
					className="scroll-mb-[calc(var(--bottom-bar-height,0px)+var(--space-3))]"
				>
					{refusal.message}
				</FieldError>
			)}
			<FieldDescription>
				Vale para a obra toda. Depois, qualquer nome se troca na própria
				unidade.
			</FieldDescription>
		</div>
	);
}
