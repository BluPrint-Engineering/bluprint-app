import type { Discipline, Plan, Structure } from "@bluprint/shared";
import { useEffect, useRef, useState } from "react";
import type { PlanDraft } from "../../api/createPlan";
import { namedLocations } from "./namedLocations";
import { type NameSource, nameHint, suggestedPlanName } from "./planName";
import { type SaveLocation, saveButtonLabel } from "./saveLabel";

function ownPlans(catalog: Discipline[] | undefined): Discipline[] {
	return catalog?.filter((discipline) => discipline.hasOwnPlan) ?? [];
}

function pickedDiscipline(
	rows: Discipline[],
	chosen: string | null,
	fromSearch: string | undefined,
): string {
	const wanted = chosen ?? fromSearch;
	if (wanted && rows.some((row) => row.id === wanted)) return wanted;
	return rows.find((row) => row.type === "general")?.id ?? rows[0]?.id ?? "";
}

function currentPlanName(
	plans: Plan[] | undefined,
	disciplineId: string,
): string | null {
	const current = plans?.find(
		(plan) => plan.disciplineId === disciplineId && plan.supersededAt === null,
	);
	return current?.name ?? null;
}

export function usePlanFields(input: {
	draft: PlanDraft | undefined;
	fileName: string;
	pageTitle: string | null;
	page: number | null;
	ready: boolean;
	origin: string | undefined;
	disciplineFromSearch: string | undefined;
	catalog: Discipline[] | undefined;
	structure: Structure | undefined;
	plans: Plan[] | undefined;
}) {
	const suggestion = suggestedPlanName({
		fileName: input.fileName,
		pageTitle: input.pageTitle,
		page: input.page,
		ready: input.ready,
	});
	const suggestionKey = suggestion
		? `${suggestion.source}:${suggestion.name}:${input.page ?? ""}`
		: null;
	const seenKey = useRef<string | null>(null);
	const edited = useRef(input.draft !== undefined);
	const [name, setName] = useState(input.draft?.name ?? "");
	const [source, setSource] = useState<NameSource | null>(null);
	const [disciplineId, setDisciplineId] = useState<string | null>(
		input.draft?.disciplineId ?? null,
	);
	const [picked, setPicked] = useState<string[] | null>(
		input.draft?.locationIds ?? null,
	);

	useEffect(() => {
		if (!suggestion || !suggestionKey || seenKey.current === suggestionKey)
			return;
		const first = seenKey.current === null;
		seenKey.current = suggestionKey;
		if (edited.current && first) return;
		edited.current = false;
		setName(suggestion.name);
		setSource(suggestion.source);
	}, [suggestion, suggestionKey]);

	const rows = ownPlans(input.catalog);
	const selectedDiscipline = pickedDiscipline(
		rows,
		disciplineId,
		input.disciplineFromSearch,
	);
	const originLocation =
		input.structure && input.origin
			? namedLocations(input.structure, [input.origin])[0]
			: undefined;
	const locationIds = picked ?? (originLocation ? [originLocation.id] : []);
	const locations: SaveLocation[] = input.structure
		? namedLocations(input.structure, locationIds)
		: [];

	return {
		name,
		hint: edited.current ? null : nameHint(source),
		onName: (next: string) => {
			edited.current = true;
			setSource(null);
			setName(next);
		},
		rows,
		disciplineId: selectedDiscipline,
		onDiscipline: setDisciplineId,
		replaced: currentPlanName(input.plans, selectedDiscipline),
		locationIds,
		onLocations: setPicked,
		locations,
		label: saveButtonLabel(locations),
		canSave:
			input.ready &&
			name.trim().length > 0 &&
			selectedDiscipline !== "" &&
			locationIds.length > 0,
	};
}
