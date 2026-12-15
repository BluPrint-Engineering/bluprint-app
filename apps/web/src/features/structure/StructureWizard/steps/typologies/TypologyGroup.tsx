import type { TypologyLocationType } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { HelpTip } from "@/components/HelpTip";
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
		description: "Só valem para áreas comuns.",
		help: "Escolhidas no Hall em cada andar, no hall de entrada e em cada área comum.",
		create: "Nova tipologia de área comum",
	},
] as const satisfies readonly {
	locationType: TypologyLocationType;
	title: string;
	description?: string;
	help?: string;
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

function Heading({
	group,
	count,
	extending,
}: {
	group: (typeof TYPOLOGY_GROUPS)[number];
	count: number;
	extending: boolean;
}) {
	const heading = (
		<h3 id={`typologies-${group.locationType}`} className="font-medium">
			{group.title}
		</h3>
	);
	const help = !extending && "help" in group ? group.help : undefined;
	return (
		<div className="flex items-baseline justify-between gap-(--space-2)">
			{help ? (
				<HelpTip
					section={`Tipologias: ${group.title}`}
					title={heading}
					className="min-w-0 flex-1"
				>
					{help}
				</HelpTip>
			) : (
				heading
			)}
			<span className="text-sm text-muted-foreground">
				{plural(count, "tipologia", "tipologias")}
			</span>
		</div>
	);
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
	const extending = cards.draft.extend !== undefined;
	const shown =
		extending && "help" in group
			? group.help
			: "description" in group
				? group.description
				: undefined;
	return (
		<section
			aria-labelledby={`typologies-${group.locationType}`}
			className="grid gap-(--space-3)"
		>
			<div
				data-tour={group.locationType === "unit" ? "catalog" : undefined}
				className="grid gap-(--space-1)"
			>
				<Heading group={group} count={items.length} extending={extending} />
				{shown && (
					<p className="text-sm text-pretty text-muted-foreground">{shown}</p>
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
