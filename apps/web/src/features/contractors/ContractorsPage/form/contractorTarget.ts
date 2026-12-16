import type { Contractor } from "@bluprint/shared";
import type {
	ContractorCreation,
	ContractorEntry,
	ContractorUpdate,
} from "../../api";

export type FormTarget =
	| { mode: "create" }
	| { mode: "edit"; contractor: Contractor; entry: ContractorEntry };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function isStringArray(value: unknown): value is string[] {
	return (
		Array.isArray(value) && value.every((item) => typeof item === "string")
	);
}

export function restoredCreation(
	variables: unknown,
): ContractorCreation | undefined {
	if (!isRecord(variables)) return undefined;
	const { name, disciplineIds, createdId } = variables;
	if (typeof name !== "string" || !isStringArray(disciplineIds)) {
		return undefined;
	}
	return typeof createdId === "string"
		? { name, disciplineIds, createdId }
		: { name, disciplineIds };
}

export function restoredUpdate(
	variables: unknown,
): ContractorUpdate | undefined {
	if (!isRecord(variables)) return undefined;
	const { contractorId, entry, name, disciplineIds } = variables;
	if (
		typeof contractorId !== "string" ||
		(entry !== "row" && entry !== "menu") ||
		typeof name !== "string" ||
		!isStringArray(disciplineIds)
	) {
		return undefined;
	}
	return { contractorId, entry, name, disciplineIds };
}

export function restoredFor(
	variables: unknown,
	target: FormTarget,
): ContractorCreation | undefined {
	if (target.mode === "create") return restoredCreation(variables);
	const update = restoredUpdate(variables);
	return update?.contractorId === target.contractor.id &&
		update.entry === target.entry
		? { name: update.name, disciplineIds: update.disciplineIds }
		: undefined;
}
