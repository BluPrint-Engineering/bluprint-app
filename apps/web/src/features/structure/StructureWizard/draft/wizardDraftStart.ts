import {
	type StructureTower,
	sameLocationName,
	type Typology,
} from "@bluprint/shared";
import { FLOOR_HALL } from "../plan/planAreas";
import type { Numbering, RangeDraft } from "./floorRanges";
import { describeTower } from "./towerNow";
import type {
	RuleDraft,
	TypologyDraft,
	WizardDraft,
} from "./wizardDraftFormat";
import { nextRangeKey, nextTowerKey, nextTypologyKey } from "./wizardDraftKeys";
import { wholeTowerRule } from "./wizardDraftRules";

export const SINGLE_TOWER_NAME = "Torre A";

export const newRange = (first = "", finals = ""): RangeDraft => ({
	key: nextRangeKey(),
	first,
	last: "",
	finals,
	noUnits: false,
});

export const FIRST_TYPOLOGY_NAME = "Tipologia A";

export function initialDraft(): WizardDraft {
	const typology: TypologyDraft = {
		key: nextTypologyKey(),
		name: FIRST_TYPOLOGY_NAME,
		rooms: [],
		locationType: "unit",
	};
	const towerKey = nextTowerKey();
	return {
		towers: [
			{
				key: towerKey,
				name: SINGLE_TOWER_NAME,
				ranges: [newRange()],
				ground: true,
				basements: 0,
				hall: false,
				entranceTypology: null,
				hallTypology: null,
			},
		],
		numbering: "digits",
		projectAreas: [],
		towerAreas: [],
		floorAreas: [],
		typologies: [typology],
		rules: [wholeTowerRule(towerKey, typology.key)],
		disciplines: [],
		adjustments: [],
	};
}

function mirroredRules(
	tower: StructureTower,
	unitTypeIds: ReadonlySet<string>,
	towerKey: string,
): RuleDraft[] | undefined {
	const units = describeTower(tower).lastFloor?.units ?? [];
	if (units.length === 0) return undefined;
	const finalsByType = new Map<string, number[]>();
	units.forEach((unit, at) => {
		const id = unit.typology?.id;
		if (id === undefined || !unitTypeIds.has(id)) return;
		finalsByType.set(id, [...(finalsByType.get(id) ?? []), at + 1]);
	});
	return [...finalsByType].map(([typology, finals]) => ({
		...wholeTowerRule(towerKey, typology),
		finals: finals.length === units.length ? "all" : finals,
	}));
}

function hallTypologyOf(
	tower: StructureTower,
	existingTypes: Typology[],
): string | null {
	const hall = describeTower(tower).lastFloor?.commonAreas.find((area) =>
		sameLocationName(area.name, FLOOR_HALL),
	);
	const id = hall?.typology?.id;
	if (id === undefined) return null;
	return existingTypes.some(
		(typology) => typology.id === id && typology.locationType === "common_area",
	)
		? id
		: null;
}

export function topFloorHasHall(tower: StructureTower): boolean {
	return (
		describeTower(tower).lastFloor?.commonAreas.some((area) =>
			sameLocationName(area.name, FLOOR_HALL),
		) ?? false
	);
}

export function extendedDraft(
	tower: StructureTower,
	existingTypes: Typology[],
): WizardDraft {
	const now = describeTower(tower);
	const unitTypes = existingTypes.filter(
		(typology) => typology.locationType === "unit",
	);
	const typologies: TypologyDraft[] = [];
	const towerKey = nextTowerKey();
	let rules = mirroredRules(
		tower,
		new Set(unitTypes.map((typology) => typology.id)),
		towerKey,
	);
	if (rules === undefined) {
		const first = unitTypes[0];
		const typology = first
			? undefined
			: {
					key: nextTypologyKey(),
					name: FIRST_TYPOLOGY_NAME,
					rooms: [],
					locationType: "unit" as const,
				};
		if (typology) typologies.push(typology);
		rules = [wholeTowerRule(towerKey, first?.id ?? typology?.key ?? "")];
	}
	const hasHall = now.lastFloor === undefined || topFloorHasHall(tower);
	const numbering: Numbering = now.lettered ? "letters" : "digits";
	return {
		extend: { towerId: tower.id },
		towers: [
			{
				key: towerKey,
				name: tower.name,
				ranges: [newRange(String((now.numbered.at(-1) ?? 0) + 1))],
				ground: false,
				basements: 0,
				hall: hasHall,
				entranceTypology: null,
				hallTypology: hasHall ? hallTypologyOf(tower, existingTypes) : null,
			},
		],
		numbering,
		projectAreas: [],
		towerAreas: [],
		floorAreas: [],
		typologies,
		rules,
		disciplines: [],
		adjustments: [],
	};
}
