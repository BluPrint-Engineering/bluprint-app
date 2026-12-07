import {
	type Discipline,
	type LocationDetail,
	MAX_EXTRA_DISCIPLINES,
} from "@bluprint/shared";
import { useRef, useState } from "react";
import { useCreateDiscipline } from "../useCreateDiscipline";
import { useBatchChoices } from "./batchChoices";
import { useChecklistFocus } from "./useChecklistFocus";
import { useTargetDisciplines } from "./useTargetDisciplines";

export function useLocationBatchDisciplines({
	projectId,
	catalog,
	towerId,
	targetIds,
	from,
}: {
	projectId: string;
	catalog: readonly Discipline[];
	towerId: string | undefined;
	targetIds: readonly string[];
	from: LocationDetail;
}) {
	const [known, setKnown] = useState<readonly Discipline[]>(catalog);
	const [creating, setCreating] = useState(false);
	const newButton = useRef<HTMLButtonElement>(null);
	const section = useRef<HTMLDivElement>(null);

	const shown = known.filter(({ type }) => type !== "general");
	const reading = useTargetDisciplines(projectId, towerId, targetIds, from);
	const focus = useChecklistFocus(section, newButton, reading.status);
	const boxes = useBatchChoices(shown, reading.reach);
	const create = useCreateDiscipline(projectId, {
		onCreated: (created) => {
			setKnown((current) => [...current, created]);
			boxes.turnOn(created.id);
			setCreating(false);
		},
		onDelivered: () => setCreating(false),
	});

	return {
		known,
		atLimit:
			shown.filter(({ type }) => type === "extra").length >=
			MAX_EXTRA_DISCIPLINES,
		section,
		newButton,
		reading,
		focus,
		boxes,
		create,
		creating,
		setCreating,
	};
}
