import { fileUrl } from "@/features/files/fileUrl";
import type { ReducedImage } from "@/features/files/reduceImage";
import { uuidV7 } from "@/lib/uuidV7";
import { loadPhoto } from "../PhotoViewer/loadPhoto";
import { PhotoViewer } from "../PhotoViewer/PhotoViewer";
import { useBlobUrl } from "../PhotoViewer/useBlobUrl";
import type { PinPhoto } from "./PhotoField";

/** An edit gets new ids: files already sent under the old ones never change, and the send cache is keyed by photo id. */
export function editedPhoto(image: ReducedImage): PinPhoto {
	return {
		id: uuidV7(),
		fileId: uuidV7(),
		thumbnailId: uuidV7(),
		image,
	};
}

export function DraftViewer({
	photo,
	getPhotos,
	onChange,
	onAdd,
	onOpen,
}: {
	photo: PinPhoto;
	getPhotos: () => PinPhoto[];
	onChange: (photos: PinPhoto[]) => void;
	onAdd: ((photos: PinPhoto[]) => void) | undefined;
	onOpen: (photoId: string | null) => void;
}) {
	const local = useBlobUrl(photo.image?.photo);
	const src = photo.image ? local : fileUrl(photo.fileId);
	const photos = getPhotos();

	async function edited(image: ReducedImage) {
		const next = editedPhoto(image);
		onChange(getPhotos().map((p) => (p.id === photo.id ? next : p)));
		onAdd?.([next]);
		onOpen(next.id);
	}

	async function remove() {
		onChange(getPhotos().filter(({ id }) => id !== photo.id));
		onOpen(null);
	}

	return (
		<PhotoViewer
			position={photos.findIndex(({ id }) => id === photo.id) + 1}
			total={photos.length}
			src={src ?? ""}
			loadSource={async () => photo.image?.photo ?? loadPhoto(photo.fileId)}
			onEdited={edited}
			onDelete={remove}
			onDone={() => onOpen(null)}
		/>
	);
}
