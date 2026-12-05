import type {
	AssignmentRule,
	TowerConflict,
} from "../../draft/assignmentRules";
import { type Numbering, stackLabel } from "../../draft/floorRanges";

export interface ConflictTextInput {
	conflicts: TowerConflict[];
	rules: AssignmentRule[];
	typologyNames: Record<string, string>;
	towerNames: Record<string, string>;
	numbering: Numbering;
	sayTower: boolean;
}

export interface ConflictText {
	title: string;
	lines: string[];
	closing: string;
	cards: Record<string, string[]>;
}

interface Side {
	key: string;
	number: number;
	typology: string;
}

interface Entry {
	first: Side;
	second: Side;
	tower: string;
	finals: number[];
	floors: number[];
}

const TITLE_ONE_PAIR = "Duas regras dão tipologia às mesmas unidades";
const TITLE_SEVERAL_PAIRS = "Há regras dando tipologia às mesmas unidades";
const CLOSING =
	"Cada unidade fica com uma tipologia só. Tire o final ou os andares repetidos de uma das regras para salvar.";

function joinWithAnd(items: string[]): string {
	const last = items.at(-1) ?? "";
	return items.length < 2 ? last : `${items.slice(0, -1).join(", ")} e ${last}`;
}

function entriesOf(input: ConflictTextInput): Entry[] {
	const { conflicts, rules, typologyNames } = input;
	const sideOf = (key: string): Side => {
		const at = rules.findIndex((rule) => rule.key === key);
		return {
			key,
			number: at + 1,
			typology: typologyNames[rules[at]?.typology ?? ""] ?? "",
		};
	};
	return conflicts
		.map((conflict): Entry => {
			const [one, other] = conflict.ruleKeys;
			const left = sideOf(one);
			const right = sideOf(other);
			const [first, second] =
				left.number <= right.number ? [left, right] : [right, left];
			return {
				first,
				second,
				tower: conflict.tower,
				finals: conflict.finals,
				floors: conflict.floors,
			};
		})
		.sort(
			(a, b) =>
				a.first.number - b.first.number || a.second.number - b.second.number,
		);
}

function alertLine(entry: Entry, input: ConflictTextInput): string {
	const { first, second, finals, floors, tower } = entry;
	const lowest = Math.min(...floors);
	const highest = Math.max(...floors);
	const unit = (floor: number, final: number) =>
		`${floor}${stackLabel(final, input.numbering)}`;
	const spans = finals.map((final) =>
		lowest === highest
			? unit(lowest, final)
			: `${unit(lowest, final)} a ${unit(highest, final)}`,
	);
	const where = input.sayTower ? `, na ${input.towerNames[tower] ?? ""}` : "";
	return `Regra ${first.number} (${first.typology}) e regra ${second.number} (${second.typology}): ${joinWithAnd(spans)}${where}.`;
}

function cardLine(entry: Entry, other: Side, input: ConflictTextInput): string {
	const { finals, floors, tower } = entry;
	const lowest = Math.min(...floors);
	const highest = Math.max(...floors);
	const several = finals.length > 1;
	const stacks = joinWithAnd(
		finals.map((final) => stackLabel(final, input.numbering)),
	);
	const where = input.sayTower ? ` da ${input.towerNames[tower] ?? ""}` : "";
	const reach =
		lowest === highest
			? `no ${lowest}º andar`
			: `do ${lowest}º ao ${highest}º andar`;
	return `${several ? "Os finais" : "O final"} ${stacks}${where}, ${reach}, ${several ? "já têm" : "já tem"} a ${other.typology} pela regra ${other.number}.`;
}

export function conflictText(input: ConflictTextInput): ConflictText | null {
	const entries = entriesOf(input);
	if (entries.length === 0) return null;

	const pairs = new Set(
		entries.map((entry) => `${entry.first.number}-${entry.second.number}`),
	);
	const cards: Record<string, string[]> = {};
	for (const entry of entries) {
		for (const [side, other] of [
			[entry.first, entry.second],
			[entry.second, entry.first],
		] as const) {
			cards[side.key] = [
				...(cards[side.key] ?? []),
				cardLine(entry, other, input),
			];
		}
	}

	return {
		title: pairs.size === 1 ? TITLE_ONE_PAIR : TITLE_SEVERAL_PAIRS,
		lines: entries.map((entry) => alertLine(entry, input)),
		closing: CLOSING,
		cards,
	};
}
