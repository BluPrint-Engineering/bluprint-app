import type { PinListItem } from "../api/pins";

export interface PinNames {
	rooms: ReadonlyMap<string, string>;
	disciplines: ReadonlyMap<string, string> | undefined;
	contractors: ReadonlyMap<string, string> | undefined;
}

export function pinDetails(
	pin: PinListItem,
	{ rooms, disciplines, contractors }: PinNames,
): string {
	const company =
		pin.contractorId === null
			? "Sem empresa"
			: contractors?.get(pin.contractorId);
	return [
		pin.roomId === null ? undefined : rooms.get(pin.roomId),
		disciplines?.get(pin.disciplineId),
		company,
	]
		.filter(Boolean)
		.join(" · ");
}
