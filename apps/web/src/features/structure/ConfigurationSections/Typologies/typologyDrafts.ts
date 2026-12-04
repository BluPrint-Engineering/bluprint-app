import type { TypologyLocationType } from "@bluprint/shared";

function isLocationType(value: unknown): value is TypologyLocationType {
	return value === "unit" || value === "common_area";
}

export function createdDraft(
	variables: unknown,
): { locationType: TypologyLocationType } | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("name" in variables) || typeof variables.name !== "string") {
		return undefined;
	}
	return "locationType" in variables && isLocationType(variables.locationType)
		? { locationType: variables.locationType }
		: undefined;
}

export function updatedDraft(
	variables: unknown,
): { typologyId: string; rooms: boolean } | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (
		!("typologyId" in variables) ||
		typeof variables.typologyId !== "string"
	) {
		return undefined;
	}
	return {
		typologyId: variables.typologyId,
		rooms: "rooms" in variables && Array.isArray(variables.rooms),
	};
}
