import type { Pin } from "@bluprint/shared";
import type { PinSubmission } from "../api/createPin";
import type { SavedPinChanges } from "../api/updateSavedPin";
import type { PinPhoto } from "../PhotoField/PhotoField";

export interface SavedDifferences {
	fields: boolean;
	point: boolean;
	photos: boolean;
	discipline: boolean;
}

const POINT_TOLERANCE = 1e-6;

const differs = (saved: number, sent: number) =>
	Math.abs(saved - sent) > POINT_TOLERANCE;

const savedPhotos = (pin: Pin) =>
	[...pin.photos].sort((a, b) => a.position - b.position);

export function differencesFrom(
	pin: Pin,
	sent: PinSubmission,
): SavedDifferences {
	return {
		fields:
			pin.title !== sent.title.trim() ||
			pin.description !== (sent.description?.trim() || null) ||
			pin.roomId !== (sent.roomId ?? null) ||
			pin.contractorId !== (sent.contractorId ?? null),
		point: differs(pin.x, sent.x) || differs(pin.y, sent.y),
		photos:
			savedPhotos(pin)
				.map(({ id }) => id)
				.join() !== sent.photos.map(({ id }) => id).join(),
		discipline:
			sent.disciplineId !== undefined && sent.disciplineId !== pin.disciplineId,
	};
}

export function changesFrom(pin: Pin, sent: PinSubmission): SavedPinChanges {
	const { fields, point } = differencesFrom(pin, sent);
	const edit = {
		pinId: pin.id,
		title: sent.title,
		description: sent.description ?? null,
		roomId: sent.roomId ?? null,
		contractorId: sent.contractorId ?? null,
	};
	return point
		? {
				...edit,
				point: { planId: sent.planId, x: sent.x, y: sent.y },
				editFields: fields,
			}
		: { ...edit, point: null };
}

export function photosOf(pin: Pin, onScreen: readonly PinPhoto[]): PinPhoto[] {
	return savedPhotos(pin).map(
		({ id, fileId, thumbnailId }) =>
			onScreen.find((photo) => photo.id === id) ?? {
				id,
				fileId,
				thumbnailId,
				image: null,
			},
	);
}

export function savedNotice(
	number: number,
	{ photos, discipline }: SavedDifferences,
): string {
	const kept =
		photos && discipline
			? "\nAs fotos e a disciplina não mudam num pin salvo e voltaram ao que foi salvo."
			: photos
				? "\nAs fotos não mudam num pin salvo e voltaram ao que foi salvo."
				: discipline
					? "\nA disciplina não muda num pin salvo e voltou ao que foi salvo."
					: "";
	return `O pin ${number} já tinha sido salvo, na versão anterior.\nToque em Atualizar pin ${number} para gravar as mudanças.${kept}`;
}
