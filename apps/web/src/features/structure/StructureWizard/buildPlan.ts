import {
	type NewLocation,
	type TypologyLocationType,
	tidyLocationName,
} from "@bluprint/shared";
import type { ReserveParts } from "../reserveText";
import { assignUnits, type DraftUnit, ruleReaches } from "./assignmentRules";
import {
	type DisciplineDefaults,
	disciplineExceptions,
} from "./disciplineAdjustments";
import { disciplineLocations } from "./disciplineLocations";
import { positionsForNewFloors } from "./floorPosition";
import { isBlankRange, towerFloors } from "./floorRanges";
import {
	entranceHallAddress,
	floorAddress,
	floorAreaAddress,
	floorHallAddress,
	groundAddress,
	projectAreaAddress,
	towerAddress,
	towerAreaAddress,
	unitAddress,
} from "./planAddresses";
import { rangeKeysByFloor } from "./planRanges";
import type {
	Plan,
	PlanArea,
	PlanAreaKind,
	PlanCommonArea,
	PlanFloor,
	PlanTower,
	PlanUnit,
} from "./planTypes";
import type { ExtendFacts } from "./towerNow";
import { FLOOR_HALL, SINGLE_TOWER_NAME, type WizardDraft } from "./wizardDraft";
import { combinedDisciplines } from "./wizardDraftDisciplines";

export type {
	Plan,
	PlanArea,
	PlanAreaKind,
	PlanCommonArea,
	PlanFloor,
	PlanTower,
	PlanTowerState,
	PlanTypologyCount,
	PlanUnit,
} from "./planTypes";

export const floorName = (floor: number) => `${floor}º andar`;

export const GROUND_FLOOR = "Térreo";
export const GROUND_HALL = "Hall de entrada";

export interface KnownTypology {
	id: string;
	name: string;
	locationType: TypologyLocationType;
}

export function buildPlan(
	draft: WizardDraft,
	idFor: (key: string) => string,
	facts?: ExtendFacts,
	known: readonly KnownTypology[] = [],
	projectDisciplines: readonly DisciplineDefaults[] = [],
): Plan {
	const locations: NewLocation[] = [];
	const numbering = draft.extend && facts ? facts.numbering : draft.numbering;
	const receivers = disciplineLocations(draft, numbering);
	const exceptions = disciplineExceptions(
		receivers,
		combinedDisciplines(draft, projectDisciplines).disciplines,
		draft.adjustments,
	);
	const add = (
		key: string,
		parentId: string | null,
		type: NewLocation["type"],
		name: string,
		position: number | undefined,
		typologyId: string | null = null,
	) => {
		const id = idFor(key);
		const differing = exceptions.get(key) ?? [];
		locations.push({
			id,
			parentId,
			type,
			name,
			...(position !== undefined && { position }),
			...(typologyId !== null && { typologyId }),
			...(differing.length > 0 && { disciplines: differing }),
		});
		return id;
	};

	const typologyNames = new Map<string, string>([
		...known.map(({ id, name }) => [id, tidyLocationName(name)] as const),
		...draft.typologies.map(
			({ key, name }) => [key, tidyLocationName(name)] as const,
		),
	]);
	const knownById = new Map(known.map((typology) => [typology.id, typology]));
	const typologyIdKey = (key: string) => `typology:${key}`;
	const resolvedId = (
		key: string | null,
		kind: TypologyLocationType,
	): string | null => {
		if (key === null) return null;
		const drafted = draft.typologies.find((typology) => typology.key === key);
		if (drafted) {
			return drafted.locationType === kind ? idFor(typologyIdKey(key)) : null;
		}
		const stored = knownById.get(key);
		return stored?.locationType === kind ? key : null;
	};
	const draftUnits: DraftUnit[] = draft.towers.flatMap((tower) =>
		(towerFloors(tower.ranges, numbering) ?? []).flatMap(({ number, stacks }) =>
			stacks.map(({ position }) => ({
				tower: tower.key,
				floor: number,
				final: position,
			})),
		),
	);
	const assignments = assignUnits(draftUnits, draft.rules);
	const outcomes = new Map(
		assignments.units.map(({ unit, outcome }) => [
			JSON.stringify([unit.tower, unit.floor, unit.final]),
			outcome,
		]),
	);
	const typedUnits = new Map<string, number>();
	let untyped = 0;
	const spend: ReserveParts = {
		units: 0,
		floorHalls: 0,
		entranceHalls: 0,
		otherAreas: 0,
	};

	const several = draft.towers.length > 1;
	const towers: PlanTower[] = [];

	draft.towers.forEach((tower, towerIndex) => {
		const name = draft.extend
			? (facts?.name ?? "")
			: several
				? tower.name.trim()
				: SINGLE_TOWER_NAME;
		const parsed = towerFloors(tower.ranges, numbering);
		if (!parsed) {
			towers.push({
				key: tower.key,
				address: towerAddress(tower.key),
				name,
				floors: [],
				areas: [],
				state: tower.ranges.every(isBlankRange) ? "blank" : "invalid",
				units: 0,
				numberedFloors: 0,
			});
			return;
		}

		const towerKey = towerAddress(tower.key);
		const towerId =
			draft.extend?.towerId ?? add(towerKey, null, "tower", name, towerIndex);
		const floors: PlanFloor[] = [];
		let position = 0;
		let towerUnits = 0;
		const placed = draft.extend
			? positionsForNewFloors(
					facts?.storedFloors ?? [],
					(parsed ?? []).map(({ number }) => number),
				)
			: undefined;

		if (tower.ground) {
			const groundKey = groundAddress(tower.key);
			const groundId = add(
				groundKey,
				towerId,
				"floor",
				GROUND_FLOOR,
				position++,
			);
			const hallKey = entranceHallAddress(tower.key);
			add(
				hallKey,
				groundId,
				"common_area",
				GROUND_HALL,
				0,
				resolvedId(tower.entranceTypology, "common_area"),
			);
			spend.entranceHalls++;
			floors.push({
				key: groundKey,
				label: GROUND_FLOOR,
				added: false,
				units: [],
				areas: [
					{
						key: hallKey,
						name: GROUND_HALL,
						kind: "entranceHall",
						typologyKey: tower.entranceTypology,
					},
				],
			});
		}

		const rangeKeys = rangeKeysByFloor(tower.ranges, numbering);
		for (const { number, stacks } of parsed) {
			const floorKey = floorAddress(tower.key, number);
			const floorId = add(
				floorKey,
				towerId,
				"floor",
				floorName(number),
				placed ? placed.get(number) : position++,
			);
			const units: PlanUnit[] = stacks.map((stack, at) => {
				const name = `${number}${stack.label}`;
				const outcome = outcomes.get(
					JSON.stringify([tower.key, number, stack.position]),
				);
				const ruled = outcome?.kind === "typology" ? outcome.typology : null;
				const reaching = draft.rules.filter((rule) =>
					ruleReaches(rule, {
						tower: tower.key,
						floor: number,
						final: stack.position,
					}),
				);
				const unitKey = unitAddress(tower.key, number, stack.position);
				const typeKey =
					ruled !== null && typologyNames.has(ruled) ? ruled : null;
				const typeId = resolvedId(typeKey, "unit");
				add(unitKey, floorId, "unit", name, at, typeId);
				const unit = {
					key: unitKey,
					name,
					range: rangeKeys.get(number) ?? "",
					rule: reaching.length === 1 ? (reaching[0]?.key ?? null) : null,
				};
				if (outcome?.kind === "conflict") {
					return { ...unit, typology: null, typologyKey: null, conflict: true };
				}
				if (typeKey === null || typeId === null) untyped++;
				else typedUnits.set(typeKey, (typedUnits.get(typeKey) ?? 0) + 1);
				return {
					...unit,
					typology:
						typeKey === null ? null : (typologyNames.get(typeKey) ?? null),
					typologyKey: typeKey,
					conflict: false,
				};
			});
			towerUnits += units.length;

			const namedAreas: {
				key: string;
				kind: PlanAreaKind;
				name: string;
				typology: string | null;
			}[] = [];
			if (tower.hall) {
				namedAreas.push({
					key: floorHallAddress(tower.key, number),
					kind: "floorHall",
					name: FLOOR_HALL,
					typology: tower.hallTypology,
				});
				spend.floorHalls++;
			}
			for (const area of draft.floorAreas) {
				if (area.tower === towerIndex && Number(area.floor) === number) {
					namedAreas.push({
						key: floorAreaAddress(tower.key, number, area.key),
						kind: "floorArea",
						name: area.name.trim(),
						typology: area.typology,
					});
					spend.otherAreas++;
				}
			}
			const areas: PlanArea[] = namedAreas.map((area, at) => {
				add(
					area.key,
					floorId,
					"common_area",
					area.name,
					stacks.length + at,
					resolvedId(area.typology, "common_area"),
				);
				return {
					key: area.key,
					kind: area.kind,
					name: area.name,
					typologyKey: area.typology,
				};
			});

			floors.push({
				key: floorKey,
				label: `${number}º`,
				added: draft.extend !== undefined,
				units,
				areas,
			});
		}
		spend.units += towerUnits;

		const towerAreas: PlanCommonArea[] = [];
		if (several) {
			draft.towerAreas.forEach((area, at) => {
				const areaKey = towerAreaAddress(tower.key, area.key);
				towerAreas.push({
					key: areaKey,
					name: area.name.trim(),
					typologyKey: area.typology,
				});
				add(
					areaKey,
					towerId,
					"common_area",
					area.name.trim(),
					position + at,
					resolvedId(area.typology, "common_area"),
				);
				spend.otherAreas++;
			});
		}

		towers.push({
			key: tower.key,
			address: towerKey,
			name,
			floors,
			areas: towerAreas,
			state: "valid",
			units: towerUnits,
			numberedFloors: parsed.length,
		});
	});

	const projectAreas: PlanCommonArea[] = [];
	draft.projectAreas.forEach((area, at) => {
		const areaKey = projectAreaAddress(area.key);
		projectAreas.push({
			key: areaKey,
			name: area.name.trim(),
			typologyKey: area.typology,
		});
		add(
			areaKey,
			null,
			"common_area",
			area.name.trim(),
			draft.towers.length + at,
			resolvedId(area.typology, "common_area"),
		);
		spend.otherAreas++;
	});

	const count = (type: NewLocation["type"]) =>
		locations.filter((location) => location.type === type).length;

	return {
		disciplines: draft.disciplines.map(({ id, name, appliesEverywhere }) => ({
			id,
			name: name.trim(),
			appliesEverywhere,
		})),
		disciplineLocations: receivers,
		projectAreas,
		typologies: draft.typologies.map(({ key, rooms, locationType }) => ({
			id: idFor(typologyIdKey(key)),
			name: typologyNames.get(key) ?? "",
			locationType,
			rooms: rooms.map((name, at) => ({
				id: idFor(`${typologyIdKey(key)}:room:${at}`),
				name,
			})),
		})),
		typologyCounts: [
			...known.map(({ id }) => id),
			...draft.typologies.map(({ key }) => key),
		]
			.filter((key) => typedUnits.has(key))
			.map((key) => ({
				key,
				name: typologyNames.get(key) ?? "",
				units: typedUnits.get(key) ?? 0,
			})),
		untyped,
		conflicts: assignments.conflicts,
		unitsByRule: assignments.reach,
		locations,
		counts: {
			towers: count("tower"),
			floors: count("floor"),
			units: count("unit"),
			commonAreas: count("common_area"),
		},
		towers,
		complete: towers.every(({ state }) => state === "valid"),
		spend,
	};
}

export const reserveUsed = (spend: ReserveParts) =>
	spend.units + spend.floorHalls + spend.entranceHalls + spend.otherAreas;
