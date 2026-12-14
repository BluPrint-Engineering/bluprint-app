import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import { disciplineFieldId } from "../draft/wizardDraftValidation";

export function DisciplineRow({
	discipline,
	error,
	onRemove,
}: {
	discipline: DisciplineDefaults;
	error: string | undefined;
	onRemove: (() => void) | undefined;
}) {
	const fieldId = disciplineFieldId(discipline.id);
	return (
		<li
			{...(error && {
				id: fieldId,
				tabIndex: -1,
				"aria-describedby": `${fieldId}-error`,
			})}
			className="flex scroll-mt-6 items-center justify-between gap-(--space-3) p-(--space-3) outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<div className="grid min-w-0 gap-(--space-1) [overflow-wrap:anywhere]">
				<p className="font-medium">{discipline.name}</p>
				<p className="text-sm text-muted-foreground">
					{discipline.type === "base"
						? "Em todos os locais"
						: discipline.appliesEverywhere
							? "Em todas as unidades e áreas comuns"
							: "Só onde for ligada"}
				</p>
				{error && <FieldError id={`${fieldId}-error`}>{error}</FieldError>}
			</div>
			{discipline.type === "base" && (
				<span className="rounded-full bg-muted px-(--space-2) py-1 text-xs font-medium">
					Padrão
				</span>
			)}
			{onRemove && (
				<Button
					type="button"
					variant="ghost"
					size="icon"
					aria-label={`Tirar a disciplina ${discipline.name}`}
					onClick={onRemove}
				>
					<X className="size-5" aria-hidden="true" />
				</Button>
			)}
		</li>
	);
}
