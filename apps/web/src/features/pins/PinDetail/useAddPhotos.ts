import type { Pin } from "@bluprint/shared";
import { useState } from "react";
import {
	ImageUnreadableError,
	reduceImage,
} from "@/features/files/reduceImage";
import { uuidV7 } from "@/lib/uuidV7";
import { usePinPhotoMutations } from "../api/pinPhotos";
import { MAX_PHOTOS, type PinPhoto } from "../PhotoField/PhotoField";
import {
	dropUnsavedPhoto,
	keepUnsavedPhoto,
	useUnsavedPhotos,
} from "./unsavedPhotos";

export const ADD_FAILED =
	"Não foi possível incluir a foto. Ela continua aqui: toque em Tentar de novo.";
export const ADD_UNREADABLE = "Não consegui abrir a foto. Escolha outra.";

export function useAddPhotos(
	projectId: string,
	pin: Pin,
	onAdded: (photoId: string) => void,
) {
	const { add } = usePinPhotoMutations(projectId, pin.id);
	const [adding, setAdding] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const unsaved = useUnsavedPhotos(pin.id);

	async function save(photo: PinPhoto) {
		try {
			await add.mutateAsync(photo);
			dropUnsavedPhoto(pin.id, photo.id);
			return true;
		} catch {
			keepUnsavedPhoto(pin.id, photo);
			setError(ADD_FAILED);
			return false;
		}
	}

	async function pick(files: File[]) {
		setError(null);
		setAdding(true);
		try {
			const room = Math.max(MAX_PHOTOS - pin.photos.length - unsaved.length, 0);
			if (files.length > room) setError(`Cabem só ${MAX_PHOTOS} fotos.`);
			let first: string | undefined;
			for (const file of files.slice(0, room)) {
				const photo = {
					id: uuidV7(),
					fileId: uuidV7(),
					thumbnailId: uuidV7(),
					image: await reduceImage(file),
				};
				if (await save(photo)) first ??= photo.id;
			}
			if (first) onAdded(first);
		} catch (err) {
			if (!(err instanceof ImageUnreadableError)) throw err;
			setError(ADD_UNREADABLE);
		} finally {
			setAdding(false);
		}
	}

	return {
		adding,
		error,
		unsaved,
		pick,
		retry: (photo: PinPhoto) => {
			setError(null);
			void save(photo);
		},
		discard: (photoId: string) => {
			setError(null);
			dropUnsavedPhoto(pin.id, photoId);
		},
	};
}
