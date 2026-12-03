import { MAX_EXTRA_DISCIPLINES } from "@bluprint/shared";
import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import {
	SectionFailure,
	SectionSkeleton,
} from "../ConfigurationSections/SectionLoad";
import {
	DISCIPLINE_LIMIT_TEXT,
	NewDisciplineDialog,
} from "../components/NewDisciplineDialog";
import {
	type DisciplineDefaults,
	listedDisciplines,
} from "./disciplineAdjustments";
import type { Edit } from "./useWizardDraft";
import type { DraftErrors, WizardDraft } from "./wizardDraft";
import { withNewDiscipline, withoutDiscipline } from "./wizardDraftDisciplines";
import { disciplineFieldId } from "./wizardDraftValidation";

export interface CatalogLoad {
	state: "loading" | "failed" | "offline" | undefined;
	retry: () => void;
}

export function DisciplineList({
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
	const listed = listedDisciplines(disciplines);
	const inDraft = new Set(draft.disciplines.map(({ id }) => id));
	const atLimit =
		listed.filter(({ type }) => type === "extra").length >=
		MAX_EXTRA_DISCIPLINES;
	const [creating, setCreating] = useState(false);
	const [removals, setRemovals] = useState(0);
	const section = useRef<HTMLElement>(null);
	const opener = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (removals > 0) (opener.current ?? section.current)?.focus();
	}, [removals]);

	return (
		<section
			ref={section}
			tabIndex={-1}
			className="grid gap-(--space-2) outline-none"
		>
			<h3 className="font-semibold">Disciplinas da obra</h3>
			{catalog.state === "loading" && listed.length === 0 && (
				<SectionSkeleton label="Carregando disciplinas" />
			)}
			{(catalog.state === "failed" || catalog.state === "offline") && (
				<SectionFailure
					state={catalog.state}
					what="as disciplinas"
					onRetry={catalog.retry}
				/>
			)}
			{listed.length > 0 && (
				<ul className="divide-y divide-border rounded-lg border border-border">
					{listed.map((discipline) => {
						const fieldId = disciplineFieldId(discipline.id);
						const error = inDraft.has(discipline.id)
							? errors[fieldId]
							: undefined;
						return (
							<li
								key={discipline.id}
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
										{discipline.appliesEverywhere
											? "Na obra toda"
											: "Só onde for ligada"}
									</p>
									{error && (
										<FieldError id={`${fieldId}-error`}>{error}</FieldError>
									)}
								</div>
								{discipline.type === "base" && (
									<span className="rounded-full bg-muted px-(--space-2) py-1 text-xs font-medium">
										Padrão
									</span>
								)}
								{inDraft.has(discipline.id) && (
									<Button
										type="button"
										variant="ghost"
										size="icon"
										aria-label={`Tirar a disciplina ${discipline.name}`}
										onClick={() => {
											if (
												edit((current) =>
													withoutDiscipline(current, discipline.id),
												)
											) {
												setRemovals((count) => count + 1);
											}
										}}
									>
										<X className="size-5" aria-hidden="true" />
									</Button>
								)}
							</li>
						);
					})}
				</ul>
			)}
			{catalog.state === undefined &&
				(atLimit ? (
					<p className="text-sm text-pretty text-muted-foreground">
						{DISCIPLINE_LIMIT_TEXT}
					</p>
				) : (
					<Button
						ref={opener}
						type="button"
						variant="ghost"
						size="lg"
						className="text-primary max-md:w-full md:justify-self-start"
						onClick={() => setCreating(true)}
					>
						<Plus aria-hidden="true" />
						Nova disciplina
					</Button>
				))}
			{creating && (
				<NewDisciplineDialog
					existing={disciplines}
					onCreate={async ({ name, appliesEverywhere }) => {
						const added = edit((current) =>
							withNewDiscipline(current, { name, appliesEverywhere }),
						);
						if (added) setCreating(false);
						return undefined;
					}}
					onClose={() => setCreating(false)}
					returnFocus={() => opener.current ?? section.current}
				/>
			)}
		</section>
	);
}
