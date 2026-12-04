import type { Typology, TypologyLocationType } from "@bluprint/shared";

export type NameDialogTarget =
	| { mode: "create"; locationType: TypologyLocationType }
	| { mode: "rename"; typology: Typology };

export const CREATE_TEXT = {
	unit: { title: "Nova tipologia", example: "Ex.: Tipologia D, Garden." },
	common_area: {
		title: "Nova tipologia de área comum",
		example: "Ex.: Hall, Corredor, Garagem.",
	},
} as const satisfies Record<TypologyLocationType, object>;

interface RestoredName {
	name: string;
	version?: number;
}

export function restoredName(
	variables: unknown,
	target: NameDialogTarget,
): RestoredName | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("name" in variables) || typeof variables.name !== "string") {
		return undefined;
	}
	if (target.mode === "create") {
		return "locationType" in variables &&
			variables.locationType === target.locationType
			? { name: variables.name }
			: undefined;
	}
	if (
		!("typologyId" in variables) ||
		variables.typologyId !== target.typology.id ||
		!("version" in variables) ||
		typeof variables.version !== "number"
	) {
		return undefined;
	}
	return { name: variables.name, version: variables.version };
}
