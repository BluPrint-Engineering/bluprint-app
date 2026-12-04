import { reservationDraft } from "../../projects/api";
import type { DuplicateSource } from "../duplicate";

export function duplicateOpener(locationId: string): string {
	return `duplicate:${locationId}`;
}

export function duplicateReservation(
	variables: unknown,
	locationId: string,
): number | undefined {
	const draft = reservationDraft(variables);
	return draft?.opener === duplicateOpener(locationId)
		? draft.reserved
		: undefined;
}

export function duplicateName(
	variables: unknown,
	locationId: string,
): string | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("locationId" in variables) || !("name" in variables)) return undefined;
	if (
		variables.locationId !== locationId ||
		typeof variables.name !== "string"
	) {
		return undefined;
	}
	return variables.name;
}

export function locationOf(source: DuplicateSource): string {
	switch (source.type) {
		case "tower":
			return source.tower.id;
		case "floor":
			return source.floor.id;
		case "unit":
			return source.unit.id;
	}
}
