import type { PinEventType, PinStatus, UpdatePin } from "@bluprint/shared";

type EditablePin = {
	title: string;
	description: string | null;
	roomId: string | null;
	contractorId: string | null;
};

export function linesForEdit(
	before: EditablePin,
	patch: UpdatePin,
): Array<Extract<PinEventType, "edited" | "contractor_changed">> {
	const description =
		patch.description === undefined ? undefined : patch.description || null;
	const edited =
		(patch.title !== undefined && patch.title !== before.title) ||
		(description !== undefined && description !== before.description) ||
		(patch.roomId !== undefined && patch.roomId !== before.roomId);
	const contractorChanged =
		patch.contractorId !== undefined &&
		patch.contractorId !== before.contractorId;

	return [
		...(edited ? (["edited"] as const) : []),
		...(contractorChanged ? (["contractor_changed"] as const) : []),
	];
}

export function lineForStatus(
	before: PinStatus,
	after: PinStatus,
): Extract<PinEventType, "completed" | "reopened"> | undefined {
	if (before === after) return undefined;
	return after === "completed" ? "completed" : "reopened";
}
