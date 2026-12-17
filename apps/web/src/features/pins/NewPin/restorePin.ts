import { createPinSchema, type Plan } from "@bluprint/shared";
import type { PinPhoto } from "../PhotoField/PhotoField";
import type { NewPinValues, PinDraft } from "./newPinValues";

export interface RestoredPin {
	draft: PinDraft;
	values: NewPinValues;
}

const keptPhotos = new Map<string, PinPhoto>();

export function keepPhotos(photos: readonly PinPhoto[]): void {
	keptPhotos.clear();
	for (const photo of photos) keptPhotos.set(photo.id, photo);
}

export function forgetPhotos(): void {
	keptPhotos.clear();
}

export function restorePin(
	variables: unknown,
	plan: Pick<Plan, "id" | "disciplineId">,
): RestoredPin | undefined {
	const stored = createPinSchema.safeParse(variables);
	if (!stored.success || stored.data.planId !== plan.id) return undefined;
	const { id, x, y, photos, ...fields } = stored.data;
	const restoredPhotos = photos.map(
		(photo): PinPhoto => keptPhotos.get(photo.id) ?? { ...photo, image: null },
	);
	return {
		draft: { id, x, y },
		values: {
			photos: restoredPhotos,
			title: fields.title,
			description: fields.description ?? "",
			roomId: fields.roomId ?? "",
			disciplineId: fields.disciplineId ?? plan.disciplineId,
			contractorId: fields.contractorId ?? "",
		},
	};
}
