import { useState } from "react";
import { useSessionDraft } from "@/features/auth";
import type { DuplicateSource } from "../duplicate";
import { copiedUnitsTakenText } from "../duplicateText";
import { nameProblem, type Scope, takenText } from "../naming";
import { renumberedUnitNames } from "./copyNames";
import { duplicateName, locationOf } from "./duplicateDrafts";

export function useDuplicateName({
	source,
	suggestion,
	scope,
	towerName,
	taken,
}: {
	source: DuplicateSource;
	suggestion: string;
	scope: Scope;
	towerName: string | undefined;
	taken: string[] | undefined;
}) {
	const restored = useSessionDraft("duplicate-location", (variables) =>
		duplicateName(variables, locationOf(source)),
	);
	const [name, setName] = useState(restored ?? suggestion);
	const [problem, setProblem] = useState<string>();

	const nameTaken =
		taken?.some((each) => each === name.trim()) === true
			? takenText(source.type, name.trim(), scope, towerName)
			: undefined;
	const otherNames = nameTaken === undefined ? taken : undefined;
	const renumbered = renumberedUnitNames(source, name.trim());

	function change(next: string) {
		setProblem(undefined);
		setName(next);
	}

	function check(): string | undefined {
		const found = nameProblem(name);
		if (found) {
			setProblem(found);
			return undefined;
		}
		return name.trim();
	}

	return {
		name,
		change,
		check,
		error: problem ?? nameTaken,
		otherNames:
			otherNames &&
			copiedUnitsTakenText(
				otherNames,
				otherNames.some((each) => renumbered.has(each)),
				towerName,
			),
	};
}
