import type {
	AssignmentRule,
	TowerConflict,
} from "../../draft/assignmentRules";

export interface ConflictTextInput {
	conflicts: TowerConflict[];
	rules: AssignmentRule[];
}

export interface ConflictText {
	lines: string[];
	closing: string;
	cards: Record<string, string>;
}

const CLOSING = "Mude os finais ou os andares de uma delas.";

function joinWithAnd(items: string[]): string {
	const last = items.at(-1) ?? "";
	return items.length < 2 ? last : `${items.slice(0, -1).join(", ")} e ${last}`;
}

function unitsOf(conflict: TowerConflict): number {
	return conflict.stacks.reduce((sum, stack) => sum + stack.floors.length, 0);
}

function sentence(first: number, second: number, units: number): string {
	const same = units === 1 ? "a mesma unidade" : `as mesmas ${units} unidades`;
	return `Regras ${first} e ${second} pegam ${same}.`;
}

export function conflictText({
	conflicts,
	rules,
}: ConflictTextInput): ConflictText | null {
	if (conflicts.length === 0) return null;
	const numberOf = (key: string) =>
		rules.findIndex((rule) => rule.key === key) + 1;

	const unitsByPair = new Map<string, number>();
	const keysByNumber = new Map<number, string>();
	const against = new Map<number, Set<number>>();
	for (const conflict of conflicts) {
		const [first, second] = conflict.ruleKeys
			.map((key) => ({ key, number: numberOf(key) }))
			.sort((a, b) => a.number - b.number);
		if (!first || !second) continue;
		const pair = `${first.number}-${second.number}`;
		unitsByPair.set(pair, (unitsByPair.get(pair) ?? 0) + unitsOf(conflict));
		for (const [side, other] of [
			[first, second],
			[second, first],
		] as const) {
			keysByNumber.set(side.number, side.key);
			against.set(
				side.number,
				(against.get(side.number) ?? new Set()).add(other.number),
			);
		}
	}

	const lines = [...unitsByPair.entries()]
		.map(([pair, units]) => {
			const [first = 0, second = 0] = pair.split("-").map(Number);
			return { first, second, units };
		})
		.sort((a, b) => a.first - b.first || a.second - b.second)
		.map(({ first, second, units }) => sentence(first, second, units));

	const cards: Record<string, string> = {};
	for (const [number, others] of against) {
		const key = keysByNumber.get(number);
		if (key === undefined) continue;
		const sorted = [...others].sort((a, b) => a - b);
		cards[key] =
			sorted.length === 1
				? `Conflito com a regra ${sorted[0]}`
				: `Conflito com as regras ${joinWithAnd(sorted.map(String))}`;
	}
	return { lines, closing: CLOSING, cards };
}

export function firstRuleInConflict(
	rules: readonly { key: string }[],
	conflicts: readonly TowerConflict[],
): string | undefined {
	const inConflict = new Set(conflicts.flatMap((each) => each.ruleKeys));
	return rules.find((rule) => inConflict.has(rule.key))?.key;
}
