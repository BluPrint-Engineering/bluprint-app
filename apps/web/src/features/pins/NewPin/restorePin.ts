import { createPinSchema, type Plan } from "@bluprint/shared";
import type { PinPhoto } from "../PhotoField/PhotoField";
import type { NewPinValues, PinDraft, UploadIds } from "./newPinValues";

export interface RestoredPin {
	draft: PinDraft;
	values: NewPinValues;
	uploadIds: Map<string, UploadIds>;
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
	const uploadIds = new Map<string, UploadIds>();
	const restoredPhotos = photos.flatMap(({ id: photoId, ...ids }) => {
		const photo = keptPhotos.get(photoId);
		if (!photo) return [];
		uploadIds.set(photoId, ids);
		return [photo];
	});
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
		uploadIds,
	};
}
