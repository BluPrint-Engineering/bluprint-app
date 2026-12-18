import type { Pin } from "@bluprint/shared";
import { fileUrl } from "@/features/files/fileUrl";
import { usePinPhotoMutations } from "../api/pinPhotos";
import { loadPhoto } from "../PhotoViewer/loadPhoto";
import { PhotoViewer } from "../PhotoViewer/PhotoViewer";
import { useCanDeletePin } from "./delete/useCanDeletePin";

export function SavedPhotoViewer({
	projectId,
	pin,
	photo,
	canEdit,
	onDone,
}: {
	projectId: string;
	pin: Pin;
	photo: Pin["photos"][number];
	canEdit: boolean;
	onDone: () => void;
}) {
	const { replace, remove } = usePinPhotoMutations(projectId, pin.id);
	const canDelete = useCanDeletePin(projectId, pin);
	return (
		<PhotoViewer
			position={photo.position + 1}
			total={pin.photos.length}
			src={fileUrl(photo.fileId)}
			loadSource={() => loadPhoto(photo.fileId)}
			onDone={onDone}
			{...(canEdit && {
				onEdited: async (image) => {
					await replace.mutateAsync({ photoId: photo.id, image });
				},
			})}
			{...(canEdit &&
				canDelete &&
				pin.photos.length > 1 && {
					onDelete: async () => {
						await remove.mutateAsync(photo.id);
						onDone();
					},
				})}
		/>
	);
}
