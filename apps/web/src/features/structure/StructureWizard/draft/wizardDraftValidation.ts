import {
	comparableLocationName,
	sameLocationName,
	sameRoomName,
} from "@bluprint/shared";
import { DISCIPLINE_LIMIT_TEXT } from "../../disciplines/NewDisciplineDialog";
import { FLOOR_HALL } from "../plan/planAreas";
import { blockedRules } from "./assignmentRules";
import {
	floorNumber,
	type Numbering,
	type RangeDraft,
	type RangeField,
	rangeFieldErrors,
	rangeOverlap,
	readRange,
	towerFloors,
} from "./floorRanges";
import type { ExtendFacts } from "./towerNow";
import type { RuleDraft, WizardDraft } from "./wizardDraftFormat";

export type TowerField = "name";

export const towerFieldId = (index: number, field: TowerField) =>
	`tower-${index}-${field}`;

export const rangeFieldId = (key: string, field: RangeField) =>
	`${key}-${field}`;

export const rangeOverlapId = (key: string) => `${key}-overlap`;

export const floorAreaFieldId = (key: string) => `floor-area-${key}`;

export const listedFloorAreas = (draft: WizardDraft) =>
	draft.floorAreas.filter((area) => area.tower < draft.towers.length);

export type RuleField = "towers" | "finals";

export const typologyFieldId = (key: string) => `${key}-name`;

export const ruleFieldId = (key: string, field: RuleField) => `${key}-${field}`;

export const disciplineFieldId = (id: string) => `discipline-${id}`;

export const DISCIPLINE_ALERT_ID = "disciplines-alert";

export type DraftErrors = Partial<Record<string, string>>;

export interface FloorAreaProblem {
	field: "name" | "floor";
	message: string;
}

export function floorAreaProblem(
	draft: WizardDraft,
	area: { tower: number; floor: string; name: string },
	before: { tower: number; floor: string; name: string }[],
): FloorAreaProblem | undefined {
	const tower = draft.towers[area.tower];
	const floors = tower && towerFloors(tower.ranges, draft.numbering);
	const numbers = floors?.map(({ number }) => number) ?? [];
	const lowest = numbers[0];
	const highest = numbers.at(-1);
	if (!tower || lowest === undefined || highest === undefined) {
		return { field: "floor", message: "Confira os andares da torre primeiro." };
	}
	const floor = Number(area.floor);
	if (!numbers.includes(floor)) {
		return {
			field: "floor",
			message:
				highest - lowest + 1 === numbers.length
					? `O andar precisa estar entre o ${lowest}º e o ${highest}º.`
					: `O ${floor}º andar não está em nenhuma faixa da torre.`,
		};
	}
	const taken = [
		...(tower.hall ? [FLOOR_HALL] : []),
		...before
			.filter(
				(other) => other.tower === area.tower && Number(other.floor) === floor,
			)
			.map((other) => other.name),
	];
	if (taken.some((name) => sameLocationName(name, area.name))) {
		return {
			field: "name",
			message: "Esse andar já tem uma área comum com esse nome.",
		};
	}
	return undefined;
}

function clashingUnit(
	range: RangeDraft,
	numbering: Numbering,
	takenUnits: string[],
): string | undefined {
	const floors = readRange(range, numbering);
	if (!floors) return undefined;
	const taken = new Map(
		takenUnits.map((name) => [comparableLocationName(name), name]),
	);
	for (let floor = floors.first; floor <= floors.last; floor++) {
		for (const stack of floors.stacks) {
			const clash = taken.get(comparableLocationName(`${floor}${stack.label}`));
			if (clash !== undefined) return clash;
		}
	}
	return undefined;
}

function extendProblem(
	facts: ExtendFacts,
	range: RangeDraft,
): string | undefined {
	const first = floorNumber(range.first);
	if (first === undefined) return undefined;
	const last = floorNumber(range.last) ?? first;
	const label = facts.named ? `A ${facts.name}` : "A obra";
	const taken = facts.takenFloors.find(
		(number) => number >= first && number <= last,
	);
	if (taken !== undefined) return `${label} já tem o ${taken}º andar.`;
	const clash = clashingUnit(range, facts.numbering, facts.takenUnits);
	return clash === undefined
		? undefined
		: `${label} já tem a unidade ${clash}. Use outro andar ou outros finais.`;
}

export function extendConflicts(
	draft: WizardDraft,
	facts: ExtendFacts,
): DraftErrors {
	if (!draft.extend) return {};
	const errors: DraftErrors = {};
	for (const tower of draft.towers) {
		for (const range of tower.ranges) {
			if (rangeFieldErrors(range, facts.numbering).first !== undefined)
				continue;
			const message = extendProblem(facts, range);
			if (message !== undefined) {
				errors[rangeFieldId(range.key, "first")] = message;
			}
		}
	}
	return errors;
}

export function validateDraft(
	draft: WizardDraft,
	facts?: ExtendFacts,
	existingNames: readonly string[] = [],
): DraftErrors {
	const errors: DraftErrors = {};
	const numbering = facts?.numbering ?? draft.numbering;
	const several = draft.towers.length > 1;

	draft.towers.forEach((tower, index) => {
		if (several) {
			const id = towerFieldId(index, "name");
			if (tower.name.trim() === "") errors[id] = "Informe o nome da torre.";
			else if (
				draft.towers.some(
					(other, at) => at < index && sameLocationName(other.name, tower.name),
				)
			) {
				errors[id] = "Já existe outra torre com esse nome.";
			}
		}

		tower.ranges.forEach((range, at) => {
			const found = rangeFieldErrors(range, numbering);
			for (const field of ["first", "last", "finals"] as const) {
				const message = found[field];
				if (message !== undefined) {
					errors[rangeFieldId(range.key, field)] = message;
				}
			}
			const overlap = rangeOverlap(tower.ranges, at);
			if (overlap !== undefined) errors[rangeOverlapId(range.key)] = overlap;
		});
	});
	if (facts) Object.assign(errors, extendConflicts(draft, facts));

	const listed = listedFloorAreas(draft);
	listed.forEach((area, index) => {
		const problem = floorAreaProblem(draft, area, listed.slice(0, index));
		if (problem) errors[floorAreaFieldId(area.key)] = problem.message;
	});

	draft.typologies.forEach((typology, index) => {
		const id = typologyFieldId(typology.key);
		if (typology.name.trim() === "") {
			errors[id] = "Informe o nome da tipologia.";
		} else if (
			existingNames.some((other) => sameRoomName(other, typology.name)) ||
			draft.typologies.some(
				(other, at) => at < index && sameRoomName(other.name, typology.name),
			)
		) {
			errors[id] = "Esse nome já existe nesta obra.";
		}
	});

	Object.assign(errors, ruleErrors(draft.rules));

	return errors;
}

const RULE_BLOCK_MESSAGES = {
	"no-tower": { field: "towers", message: "Escolha ao menos uma torre." },
	"no-final": { field: "finals", message: "Escolha ao menos um final." },
} as const;

export function ruleErrors(rules: RuleDraft[]): DraftErrors {
	const errors: DraftErrors = {};
	for (const { ruleKey, reason } of blockedRules(rules, [])) {
		if (reason === "conflict") continue;
		const { field, message } = RULE_BLOCK_MESSAGES[reason];
		errors[ruleFieldId(ruleKey, field)] = message;
	}
	return errors;
}

export function typologyNameTakenErrors(
	draft: WizardDraft,
	names: readonly string[],
): DraftErrors {
	const errors: DraftErrors = {};
	for (const typology of draft.typologies) {
		if (names.some((name) => sameRoomName(name, typology.name))) {
			errors[typologyFieldId(typology.key)] = "Esse nome já existe nesta obra.";
		}
	}
	return errors;
}

export function disciplineNameTakenErrors(
	draft: WizardDraft,
	name: string,
	disciplineId: string | undefined,
): DraftErrors {
	const message = `${name} já existe nesta obra.`;
	// The row comes from the refused id, never from the name: the API folds letters such as Æ that the browser keeps.
	// A refusal that names no draft row, as from an API without disciplineId, still shows in the step alert.
	const refused = draft.disciplines.find(({ id }) => id === disciplineId);
	return refused
		? { [disciplineFieldId(refused.id)]: message }
		: { [DISCIPLINE_ALERT_ID]: message };
}

export const disciplineLimitErrors = (): DraftErrors => ({
	[DISCIPLINE_ALERT_ID]: DISCIPLINE_LIMIT_TEXT,
});

export function keptDisciplineRefusals(
	errors: DraftErrors,
	before: WizardDraft,
	after: WizardDraft,
): DraftErrors {
	const names = new Map(after.disciplines.map((d) => [d.id, d.name]));
	const kept: DraftErrors = {};
	for (const discipline of before.disciplines) {
		const field = disciplineFieldId(discipline.id);
		if (names.get(discipline.id) === discipline.name && errors[field]) {
			kept[field] = errors[field];
		}
	}
	const removed = before.disciplines.some((d) => !names.has(d.id));
	if (!removed && errors[DISCIPLINE_ALERT_ID]) {
		kept[DISCIPLINE_ALERT_ID] = errors[DISCIPLINE_ALERT_ID];
	}
	return kept;
}

export type DraftSection = "towers" | "areas" | "types" | "disciplines";

export function firstInvalidField(
	draft: WizardDraft,
	errors: DraftErrors,
): { id: string; section: DraftSection } | undefined {
	const fields: { id: string; error?: string; section: DraftSection }[] = [
		...draft.towers.flatMap((tower, index) => [
			{ id: towerFieldId(index, "name"), section: "towers" as const },
			...tower.ranges.flatMap((range) => [
				{ id: rangeFieldId(range.key, "first"), section: "towers" as const },
				{
					id: rangeFieldId(range.key, "first"),
					error: rangeOverlapId(range.key),
					section: "towers" as const,
				},
				{ id: rangeFieldId(range.key, "last"), section: "towers" as const },
				{ id: rangeFieldId(range.key, "finals"), section: "towers" as const },
			]),
		]),
		...listedFloorAreas(draft).map((area) => ({
			id: floorAreaFieldId(area.key),
			section: "areas" as const,
		})),
		...draft.typologies.map((typology) => ({
			id: typologyFieldId(typology.key),
			section: "types" as const,
		})),
		...draft.rules.flatMap((rule) =>
			(["towers", "finals"] as const).map((field) => ({
				id: ruleFieldId(rule.key, field),
				section: "types" as const,
			})),
		),
		{ id: DISCIPLINE_ALERT_ID, section: "disciplines" as const },
		...draft.disciplines.map((discipline) => ({
			id: disciplineFieldId(discipline.id),
			section: "disciplines" as const,
		})),
	];
	const found = fields.find(
		(field) => errors[field.error ?? field.id] !== undefined,
	);
	return found && { id: found.id, section: found.section };
}
