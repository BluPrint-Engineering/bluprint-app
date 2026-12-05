import { MAX_LOCATIONS_PER_REQUEST, type Typology } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { availableUnitsOf } from "../../../projects/api";
import { projectUnitsQueryOptions } from "../../api/structure";
import type { ReserveMode } from "../../locations/reserveText";
import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import type { ExtendFacts } from "../draft/towerNow";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import { buildPlan, reserveUsed } from "../plan/buildPlan";
import type { ReserveBalance } from "./Preview";

const identity = (key: string) => key;

export function usePlanPreview({
	projectId,
	draft,
	facts,
	existing,
	createError,
	extending,
	projectDisciplines,
}: {
	projectId: string;
	draft: WizardDraft;
	facts: ExtendFacts | undefined;
	existing: readonly Typology[];
	createError: unknown;
	extending: boolean;
	projectDisciplines: readonly DisciplineDefaults[];
}) {
	const units = useQuery(projectUnitsQueryOptions(projectId));
	const known = useMemo(
		() =>
			existing.map(({ id, name, locationType }) => ({
				id,
				name,
				locationType,
			})),
		[existing],
	);
	const preview = useMemo(
		() => buildPlan(draft, identity, facts, known, projectDisciplines),
		[draft, facts, known, projectDisciplines],
	);
	const remaining = units.data?.remaining ?? availableUnitsOf(createError);
	const used = reserveUsed(preview.spend);
	const over = preview.complete && remaining !== undefined && used > remaining;
	const tooLarge = preview.locations.length > MAX_LOCATIONS_PER_REQUEST;
	const conflicting = preview.conflicts.length > 0;
	const mode: ReserveMode = extending ? "add" : "create";
	const balance: ReserveBalance = units.isPending
		? { state: "loading" }
		: units.data
			? {
					state: "ready",
					reserved: units.data.reserved,
					remaining: units.data.remaining,
				}
			: { state: "unknown" };
	return {
		preview,
		known,
		balance,
		mode,
		remaining,
		used,
		over,
		tooLarge,
		conflicting,
		blocked: conflicting || over || tooLarge,
		refetchUnits: () => void units.refetch(),
	};
}

export type PlanState = ReturnType<typeof usePlanPreview>;
