import type { Pin } from "@bluprint/shared";
import { useEffect, useState } from "react";
import {
	ImageUnreadableError,
	reduceImage,
} from "@/features/files/reduceImage";
import { uuidV7 } from "@/lib/uuidV7";
import { usePinPhotoMutations } from "../api/pinPhotos";
import { MAX_PHOTOS, type PinPhoto } from "../PhotoField/PhotoField";

export const ADD_FAILED =
	"Não foi possível incluir a foto. Ela continua aqui: toque em Tentar de novo.";
export const ADD_UNREADABLE = "Não consegui abrir a foto. Escolha outra.";

const unsavedByPin = new Map<string, PinPhoto[]>();

export function forgetUnsavedPhotos(): void {
	unsavedByPin.clear();
}

export function useAddPhotos(
	projectId: string,
	pin: Pin,
	onAdded: (photoId: string) => void,
) {
	const { add } = usePinPhotoMutations(projectId, pin.id);
	const [adding, setAdding] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [unsaved, setUnsaved] = useState<PinPhoto[]>(
		() => unsavedByPin.get(pin.id) ?? [],
	);
	useEffect(() => {
		if (unsaved.length) unsavedByPin.set(pin.id, unsaved);
		else unsavedByPin.delete(pin.id);
	}, [pin.id, unsaved]);

	async function save(photo: PinPhoto) {
		try {
			await add.mutateAsync(photo);
			setUnsaved((kept) => kept.filter(({ id }) => id !== photo.id));
			return true;
		} catch {
			setUnsaved((kept) =>
				kept.some(({ id }) => id === photo.id) ? kept : [...kept, photo],
			);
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
			setUnsaved((kept) => kept.filter(({ id }) => id !== photoId));
		},
	};
}
