import { useRef, useState } from "react";
import { useSessionDraft } from "@/features/auth";
import type { DuplicateSource } from "../duplicate";
import { duplicateReservation, locationOf } from "./duplicateDrafts";

export function useDuplicateReservation(source: DuplicateSource) {
	const restoredReservation = useSessionDraft(
		"change-reservation",
		(variables) => duplicateReservation(variables, locationOf(source)),
	);
	const [reserving, setReserving] = useState(restoredReservation !== undefined);
	const alterReservation = useRef<HTMLButtonElement>(null);
	return { reserving, setReserving, alterReservation };
}
