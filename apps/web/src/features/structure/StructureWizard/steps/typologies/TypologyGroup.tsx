import type { TypologyLocationType } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { plural } from "../../../plural";
import type { CatalogTypology } from "../../draft/typologyCatalog";
import type { Edit } from "../../draft/useWizardDraft";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import type { DraftErrors } from "../../draft/wizardDraftValidation";
import { ExistingTypologyCard } from "./ExistingTypologyCard";
import { TypologyCard } from "./TypologyCard";

export const TYPOLOGY_GROUPS = [
	{ locationType: "unit", title: "Unidades", create: "Nova tipologia" },
	{
		locationType: "common_area",
		title: "Áreas comuns",
		description:
			"Escolhidas no Hall em cada andar, no hall de entrada e em cada área comum.",
		create: "Nova tipologia de área comum",
	},
] as const satisfies readonly {
	locationType: TypologyLocationType;
	title: string;
	description?: string;
	create: string;
}[];

function TypologyCards({
	items,
	draft,
	errors,
	edit,
	used,
	atLimit,
	onCopy,
}: {
	items: readonly CatalogTypology[];
	draft: WizardDraft;
	errors: DraftErrors;
	edit: Edit;
	used: readonly string[];
	atLimit: boolean;
	onCopy: (typology: CatalogTypology, opener: HTMLElement) => void;
}) {
	return items.map((typology) => {
		if (typology.existing) {
			return (
				<ExistingTypologyCard
					key={typology.key}
					typology={typology}
					copyDisabled={atLimit}
					onCopy={(opener) => onCopy(typology, opener)}
				/>
			);
		}
		const drafted = draft.typologies.find((item) => item.key === typology.key);
		if (!drafted) return null;
		return (
			<TypologyCard
				key={typology.key}
				typology={drafted}
				errors={errors}
				edit={edit}
				used={used}
				copyDisabled={atLimit}
				onCopy={(opener) => onCopy(typology, opener)}
			/>
		);
	});
}

export function TypologyGroup({
	group,
	items,
	desktop,
	onCreate,
	...cards
}: React.ComponentProps<typeof TypologyCards> & {
	group: (typeof TYPOLOGY_GROUPS)[number];
	desktop: boolean;
	onCreate: (opener: HTMLElement) => void;
}) {
	return (
		<section
			aria-labelledby={`typologies-${group.locationType}`}
			className="grid gap-(--space-3)"
		>
			<div className="grid gap-(--space-1)">
				<div className="flex items-baseline justify-between gap-(--space-2)">
					<h3 id={`typologies-${group.locationType}`} className="font-medium">
						{group.title}
					</h3>
					<span className="text-sm text-muted-foreground">
						{plural(items.length, "tipologia", "tipologias")}
					</span>
				</div>
				{"description" in group && group.description && (
					<p className="text-sm text-pretty text-muted-foreground">
						{group.description}
					</p>
				)}
			</div>
			<div
				className={cn(
					"grid gap-(--space-3)",
					desktop && "grid-cols-[repeat(auto-fit,minmax(240px,1fr))]",
				)}
			>
				<TypologyCards items={items} {...cards} />
			</div>
			<Button
				type="button"
				variant="outline"
				className="justify-self-start"
				disabled={cards.atLimit}
				onClick={(event) => onCreate(event.currentTarget)}
			>
				<Plus className="size-5" aria-hidden="true" />
				{group.create}
			</Button>
		</section>
	);
}
