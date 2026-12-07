import { useState } from "react";
import { batchMixedText } from "../disciplinesText";
import type { ChecklistRow } from "./DisciplineChecklist";

export interface Reach {
	on: number;
	of: number;
}

type Current = boolean | "mixed";

function currentOf({ on, of }: Reach): Current {
	if (on === 0) return false;
	return on === of ? true : "mixed";
}

function nextChoice(
	current: Current,
	choice: boolean | undefined,
): boolean | undefined {
	if (current === "mixed") {
		if (choice === undefined) return true;
		return choice ? false : undefined;
	}
	const flipped = !(choice ?? current);
	return flipped === current ? undefined : flipped;
}

export function useBatchChoices(
	disciplines: readonly { id: string; name: string }[],
	reach: (disciplineId: string) => Reach,
) {
	const [choices, setChoices] = useState<ReadonlyMap<string, boolean>>(
		() => new Map(),
	);
	const listed = disciplines.map(({ id, name }) => {
		const counted = reach(id);
		return {
			id,
			name,
			counted,
			current: currentOf(counted),
			choice: choices.get(id),
		};
	});

	function choose(id: string, choice: boolean | undefined) {
		setChoices((before) => {
			const after = new Map(before);
			if (choice === undefined) after.delete(id);
			else after.set(id, choice);
			return after;
		});
	}

	const rows: ChecklistRow[] = listed.map(
		({ id, name, counted, current, choice }) => ({
			id,
			name,
			checked: choice ?? (current === "mixed" ? "indeterminate" : current),
			detail:
				current === "mixed"
					? batchMixedText(counted.on, counted.of)
					: undefined,
		}),
	);

	return {
		rows,
		on: listed
			.filter(({ current, choice }) => choice === true && current !== true)
			.map(({ id }) => id),
		off: listed
			.filter(({ current, choice }) => choice === false && current !== false)
			.map(({ id }) => id),
		toggle(id: string) {
			const found = listed.find((each) => each.id === id);
			if (found) choose(id, nextChoice(found.current, found.choice));
		},
		turnOn(id: string) {
			choose(id, true);
		},
	};
}
