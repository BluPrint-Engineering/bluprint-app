import type { NewLocation, StructureCounts } from "@bluprint/shared";
import type { DisciplineException } from "../draft/disciplineAdjustments";

export type AddLocation = (
	key: string,
	parentId: string | null,
	type: NewLocation["type"],
	name: string,
	position: number | undefined,
	typologyId?: string | null,
) => string;

export function locationList(
	idFor: (key: string) => string,
	exceptions: ReadonlyMap<string, DisciplineException[]>,
): { locations: NewLocation[]; add: AddLocation } {
	const locations: NewLocation[] = [];
	const add: AddLocation = (
		key,
		parentId,
		type,
		name,
		position,
		typologyId = null,
	) => {
		const id = idFor(key);
		const differing = exceptions.get(key) ?? [];
		locations.push({
			id,
			parentId,
			type,
			name,
			...(position !== undefined && { position }),
			...(typologyId !== null && { typologyId }),
			...(differing.length > 0 && { disciplines: differing }),
		});
		return id;
	};
	return { locations, add };
}

export function locationCounts(
	locations: readonly NewLocation[],
): StructureCounts {
	const count = (type: NewLocation["type"]) =>
		locations.filter((location) => location.type === type).length;
	return {
		towers: count("tower"),
		floors: count("floor"),
		units: count("unit"),
		commonAreas: count("common_area"),
	};
}
