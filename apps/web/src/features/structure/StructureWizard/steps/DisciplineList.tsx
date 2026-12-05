import { MAX_EXTRA_DISCIPLINES } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	SectionFailure,
	SectionSkeleton,
} from "../../ConfigurationSections/SectionLoad";
import {
	DISCIPLINE_LIMIT_TEXT,
	NewDisciplineDialog,
} from "../../disciplines/NewDisciplineDialog";
import {
	type DisciplineDefaults,
	listedDisciplines,
} from "../draft/disciplineAdjustments";
import type { Edit } from "../draft/useWizardDraft";
import {
	withNewDiscipline,
	withoutDiscipline,
} from "../draft/wizardDraftDisciplines";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import type { DraftErrors } from "../draft/wizardDraftValidation";
import { disciplineFieldId } from "../draft/wizardDraftValidation";
import { DisciplineRow } from "./DisciplineRow";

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
	const remove = (id: string) => {
		if (edit((current) => withoutDiscipline(current, id))) {
			setRemovals((count) => count + 1);
		}
	};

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
						const drafted = inDraft.has(discipline.id);
						return (
							<DisciplineRow
								key={discipline.id}
								discipline={discipline}
								error={
									drafted ? errors[disciplineFieldId(discipline.id)] : undefined
								}
								onRemove={drafted ? () => remove(discipline.id) : undefined}
							/>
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
