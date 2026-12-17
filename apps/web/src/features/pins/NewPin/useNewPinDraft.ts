import type { LocationDetail, Plan } from "@bluprint/shared";
import { useState } from "react";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { uuidV7 } from "@/lib/uuidV7";
import { pinColorOf } from "../PinList/pinColor";
import type { PlanPins } from "../PinList/usePlanPins";
import type { NewPinSetup, PinDraft } from "./newPinValues";
import { forgetPhotos, restorePin } from "./restorePin";
import { DELIVERED, NO_DISCIPLINE } from "./saveFailure";

type PlacedPin = PinDraft & { disciplineId: string };

export function newPinSetup(
	plan: Plan,
	location: Pick<LocationDetail, "disciplines" | "rooms">,
	{ catalog, contractors }: PlanPins,
): NewPinSetup {
	return {
		plan,
		onGeneral:
			catalog.find(({ id }) => id === plan.disciplineId)?.type === "general",
		disciplines: location.disciplines.filter(({ applies }) => applies),
		rooms: location.rooms,
		contractors,
		colorOf: pinColorOf(catalog),
	};
}

export function newPinBlock(
	canAddPins: boolean,
	setup: NewPinSetup | undefined,
): string | null {
	if (!canAddPins) return DELIVERED;
	if (setup?.disciplines.length === 0) return NO_DISCIPLINE;
	return null;
}

export function useNewPinDraft(plan: Pick<Plan, "id" | "disciplineId">) {
	const restored = useSessionDraft("create-pin", (variables) =>
		restorePin(variables, plan),
	);
	const clearStored = useClearSessionDraft("create-pin");
	const [draft, setDraft] = useState<PlacedPin | null>(
		restored
			? { ...restored.draft, disciplineId: restored.values.disciplineId }
			: null,
	);

	return {
		draft,
		restored:
			restored && draft?.id === restored.draft.id ? restored : undefined,
		place(point: { x: number; y: number }) {
			setDraft((current) =>
				current
					? { ...current, ...point }
					: { id: uuidV7(), ...point, disciplineId: plan.disciplineId },
			);
		},
		pickDiscipline(disciplineId: string) {
			setDraft((current) => current && { ...current, disciplineId });
		},
		close() {
			setDraft(null);
			clearStored();
			forgetPhotos();
		},
	};
}
