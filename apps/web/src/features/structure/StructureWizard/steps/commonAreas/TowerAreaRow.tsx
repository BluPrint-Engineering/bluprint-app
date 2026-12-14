import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import {
	AREA_TOWER_FOOTER,
	chosenTowerKeys,
	towerAreaFieldId,
} from "../../draft/towerChoice";
import { type catalogOf, typologyNameOf } from "../../draft/typologyCatalog";
import type {
	TowerAreaDraft,
	WizardDraft,
} from "../../draft/wizardDraftFormat";
import { TowersMenu } from "../TowersMenu";

export function TowerAreaRow({
	area,
	draft,
	catalog,
	error,
	onTowers,
	onRemove,
}: {
	area: TowerAreaDraft;
	draft: WizardDraft;
	catalog: ReturnType<typeof catalogOf>;
	error: string | undefined;
	onTowers: (keys: string[]) => void;
	onRemove: () => void;
}) {
	const towerKeys = draft.towers.map((tower) => tower.key);
	const chosen = chosenTowerKeys(area.towers, towerKeys);
	const id = towerAreaFieldId(area.key);
	const typeName = typologyNameOf(catalog, area.typology);
	return (
		<li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-(--space-2) gap-y-(--space-2) py-(--space-2) pr-(--space-2) pl-(--space-4) md:flex md:gap-(--space-3)">
			<span className="grid min-w-0 gap-0.5">
				<span className="font-medium [overflow-wrap:anywhere]">
					{area.name}
				</span>
				{typeName !== undefined && (
					<span className="text-sm text-muted-foreground">{typeName}</span>
				)}
			</span>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				aria-label={`Tirar ${area.name}`}
				className="md:order-3"
				onClick={onRemove}
			>
				<X className="size-5" aria-hidden="true" />
			</Button>
			<div className="col-span-2 grid justify-items-start gap-(--space-1) md:order-2 md:w-[220px] md:shrink-0">
				<TowersMenu
					id={id}
					label={`Torres de ${area.name}`}
					towers={draft.towers}
					chosen={chosen}
					invalid={error !== undefined}
					describedBy={error === undefined ? undefined : `${id}-error`}
					footer={
						chosen.length === towerKeys.length ? AREA_TOWER_FOOTER : undefined
					}
					onChange={onTowers}
				/>
				{error !== undefined && (
					<FieldError id={`${id}-error`}>{error}</FieldError>
				)}
			</div>
		</li>
	);
}
