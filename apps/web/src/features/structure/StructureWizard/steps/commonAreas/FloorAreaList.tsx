import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { areaFloorLabel } from "../../draft/areaFloor";
import { type catalogOf, typologyNameOf } from "../../draft/typologyCatalog";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import { SINGLE_TOWER_NAME } from "../../draft/wizardDraftStart";
import {
	type DraftErrors,
	floorAreaFieldId,
	listedFloorAreas,
} from "../../draft/wizardDraftValidation";
import { areaLabel } from "./AreaTags";

export function FloorAreaList({
	draft,
	errors,
	catalog,
	onRemove,
}: {
	draft: WizardDraft;
	errors: DraftErrors;
	catalog: ReturnType<typeof catalogOf>;
	onRemove: (key: string) => void;
}) {
	const places = listedFloorAreas(draft);
	const towerName = (key: string) =>
		draft.towers.length > 1
			? (draft.towers.find((tower) => tower.key === key)?.name ?? "")
			: SINGLE_TOWER_NAME;
	const basementsOf = (key: string) =>
		draft.towers.find((tower) => tower.key === key)?.basements ?? 0;
	if (places.length === 0) {
		return <span className="text-sm text-muted-foreground">Nenhuma.</span>;
	}
	return (
		<ul className="grid rounded-xl bg-card shadow-(--ring-hairline)">
			{places.map((area) => {
				const id = floorAreaFieldId(area.key);
				const error = errors[id];
				return (
					<li
						key={area.key}
						id={id}
						tabIndex={-1}
						aria-describedby={error ? `${id}-error` : undefined}
						className="flex min-h-14 scroll-mt-6 items-center gap-(--space-2) pl-(--space-4) outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						<span className="grid min-w-0 flex-1 gap-(--space-1) [overflow-wrap:anywhere]">
							<span>
								<span className="font-medium">
									{areaLabel(area.name, typologyNameOf(catalog, area.typology))}
								</span>
								<span className="text-sm text-muted-foreground">
									{` · ${towerName(area.tower)}, ${areaFloorLabel(area.floor, basementsOf(area.tower))}`}
								</span>
							</span>
							{error && <FieldError id={`${id}-error`}>{error}</FieldError>}
						</span>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label={`Tirar ${area.name}`}
							onClick={() => onRemove(area.key)}
						>
							<X className="size-5" aria-hidden="true" />
						</Button>
					</li>
				);
			})}
		</ul>
	);
}
