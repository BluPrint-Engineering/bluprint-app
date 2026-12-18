import { SlidersHorizontal, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { joinWithAnd } from "../../disciplines/disciplinesText";
import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import type { Edit } from "../draft/useWizardDraft";
import {
	type AdjustmentDraft,
	withoutAdjustment,
} from "../draft/wizardDraftDisciplines";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import { buildPlan } from "../plan/buildPlan";
import {
	basementAddress,
	groundAddress,
	towerAddress,
} from "../plan/planAddresses";
import { basementName, floorName, GROUND_FLOOR } from "../plan/planNames";
import type { CatalogLoad } from "./DisciplineList";
import { DraftBatch, draftTowerName } from "./DraftBatch";

const MOST_NAMED = 3;

const places = (count: number) =>
	`${count} ${count === 1 ? "local" : "locais"}`;

function basementDepth(tower: string, floor: string): number | undefined {
	const prefix = basementAddress(tower, 0).slice(0, -1);
	if (!floor.startsWith(prefix)) return undefined;
	const depth = Number(floor.slice(prefix.length));
	return Number.isInteger(depth) ? depth : undefined;
}

function floorLabel(draft: WizardDraft, floor: string): string | undefined {
	const index = draft.towers.findIndex(({ key }) =>
		floor.startsWith(`${towerAddress(key)}:`),
	);
	const tower = draft.towers[index];
	if (!tower) return undefined;
	const name = draftTowerName(draft, index);
	const basement = basementDepth(tower.key, floor);
	const where =
		basement !== undefined
			? basementName(basement, tower.basements)
			: floor === groundAddress(tower.key)
				? GROUND_FLOOR
				: floorName(
						Number(floor.slice(`${towerAddress(tower.key)}:floor:`.length)),
					);
	return name === "" ? where : `${where}, ${name}`;
}

function towerLabel(draft: WizardDraft, tower: string): string {
	const index = draft.towers.findIndex(
		({ key }) => towerAddress(key) === tower,
	);
	const single = !draft.extend && draft.towers.length === 1;
	return (!single && draftTowerName(draft, index)) || "Torre única";
}

function markedNames(
	addresses: readonly string[],
	names: ReadonlyMap<string, string>,
): string | undefined {
	const named = addresses.flatMap((address) => names.get(address) ?? []);
	return named.length === addresses.length && named.length <= MOST_NAMED
		? joinWithAnd(named)
		: undefined;
}

function adjustmentTitle(
	draft: WizardDraft,
	adjustment: AdjustmentDraft,
	names: ReadonlyMap<string, string>,
): { label: string; heading: string } {
	const { target, addresses } = adjustment;
	const counted = (label: string) => ({
		label,
		heading: `${label} · ${places(addresses.length)}`,
	});
	if (target.kind === "floor") {
		return counted(floorLabel(draft, target.floor) ?? "Um andar");
	}
	if (target.kind === "tower") return counted(towerLabel(draft, target.tower));
	const named = markedNames(addresses, names);
	if (named !== undefined) return counted(named);
	const label = `${addresses.length} locais marcados`;
	return { label, heading: label };
}

function effectLines(
	adjustment: AdjustmentDraft,
	disciplines: readonly DisciplineDefaults[],
): string {
	const nameOf = (id: string) =>
		disciplines.find((discipline) => discipline.id === id)?.name;
	const named = (ids: readonly string[]) =>
		ids.flatMap((id) => nameOf(id) ?? []);
	const on = named(adjustment.on);
	const off = named(adjustment.off);
	return [
		on.length > 0 && `Liga ${joinWithAnd(on)}.`,
		off.length > 0 && `Desliga ${joinWithAnd(off)}.`,
	]
		.filter(Boolean)
		.join(" ");
}

export function AdjustmentList({
	draft,
	edit,
	disciplines,
	catalog,
}: {
	draft: WizardDraft;
	edit: Edit;
	disciplines: readonly DisciplineDefaults[];
	catalog: CatalogLoad;
}) {
	const extending = draft.extend !== undefined;
	const [opened, setOpened] = useState(false);
	const trigger = useRef<HTMLButtonElement>(null);
	const hasMarked = draft.adjustments.some(
		({ target }) => target.kind === "marked",
	);
	const names = useMemo(
		() =>
			new Map(
				hasMarked
					? buildPlan(draft, (key) => key).locations.map(
							({ id, name }) => [id, name] as const,
						)
					: [],
			),
		[draft, hasMarked],
	);

	return (
		<section data-tour="adjustments" className="grid gap-(--space-2)">
			<h3 className="font-semibold">Ajustes por local</h3>
			<p className="text-sm text-muted-foreground">
				{extending
					? "Marque locais na prévia ou escolha as unidades e áreas comuns de um andar ou de uma torre."
					: "Marque locais na prévia ou escolha um andar ou torre."}
			</p>
			{draft.adjustments.length === 0 ? (
				<p className="rounded-lg border border-border p-(--space-3) text-sm text-muted-foreground">
					<TextLines>
						{extending
							? "Nenhum ajuste.\nCada local começa com suas disciplinas padrão."
							: "Nenhum ajuste."}
					</TextLines>
				</p>
			) : (
				<ul className="divide-y divide-border rounded-lg border border-border">
					{draft.adjustments.map((adjustment) => {
						const { label, heading } = adjustmentTitle(
							draft,
							adjustment,
							names,
						);
						const effect = effectLines(adjustment, disciplines);
						return (
							<li
								key={adjustment.key}
								className="flex items-center justify-between gap-(--space-3) py-(--space-2) pl-(--space-3)"
							>
								<div className="min-w-0 [overflow-wrap:anywhere]">
									<p className="font-medium">{heading}</p>
									{effect !== "" && (
										<p className="text-sm text-muted-foreground">{effect}</p>
									)}
								</div>
								<Button
									type="button"
									variant="ghost"
									size="icon"
									aria-label={`Tirar o ajuste de ${label}`}
									onClick={() =>
										edit((current) =>
											withoutAdjustment(current, adjustment.key),
										)
									}
								>
									<X className="size-5" aria-hidden="true" />
								</Button>
							</li>
						);
					})}
				</ul>
			)}
			<Button
				ref={trigger}
				type="button"
				variant="ghost"
				className="justify-self-start text-primary"
				disabled={catalog.state !== undefined}
				onClick={() => setOpened(true)}
			>
				<SlidersHorizontal className="size-5" aria-hidden="true" />
				Ajustar disciplinas
			</Button>
			{opened && (
				<DraftBatch
					draft={draft}
					edit={edit}
					disciplines={disciplines}
					onClose={() => setOpened(false)}
					returnFocus={() => trigger.current}
				/>
			)}
		</section>
	);
}
