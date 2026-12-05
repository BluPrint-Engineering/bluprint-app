import { X } from "lucide-react";
import { type catalogOf, typologyNameOf } from "../../draft/typologyCatalog";
import type { AreaDraft } from "../../draft/wizardDraftFormat";

export function areaLabel(
	name: string,
	typologyName: string | undefined,
): string {
	return typologyName ? `${name} · ${typologyName}` : name;
}

export function AreaTags({
	areas,
	catalog,
	onRemove,
}: {
	areas: AreaDraft[];
	catalog: ReturnType<typeof catalogOf>;
	onRemove: (index: number) => void;
}) {
	if (areas.length === 0) return null;
	return (
		<ul className="flex flex-wrap gap-(--space-2)">
			{areas.map((area, index) => (
				<li
					key={area.key}
					className="inline-flex min-h-8 items-center gap-1 rounded-full bg-muted pl-3 text-sm"
				>
					<span className="[overflow-wrap:anywhere]">
						{areaLabel(area.name, typologyNameOf(catalog, area.typology))}
					</span>
					<button
						type="button"
						aria-label={`Tirar ${area.name}`}
						onClick={() => onRemove(index)}
						className="relative grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground outline-none after:absolute after:-inset-2 hover:text-foreground focus-visible:shadow-(--shadow-focus)"
					>
						<X className="size-4" aria-hidden="true" />
					</button>
				</li>
			))}
		</ul>
	);
}
