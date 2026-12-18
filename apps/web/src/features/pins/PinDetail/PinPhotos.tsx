import type { Pin } from "@bluprint/shared";
import { Camera } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { fileUrl } from "@/features/files/fileUrl";
import {
	ImageUnreadableError,
	reduceImage,
} from "@/features/files/reduceImage";
import { uuidV7 } from "@/lib/uuidV7";
import { usePinPhotoMutations } from "../api/pinPhotos";
import { MAX_PHOTOS } from "../PhotoField/PhotoField";
import { loadPhoto } from "../PhotoViewer/loadPhoto";
import { PhotoViewer } from "../PhotoViewer/PhotoViewer";
import { useCanDeletePin } from "./delete/useCanDeletePin";

export const ADD_FAILED = "Não foi possível incluir a foto. Tente de novo.";
export const ADD_UNREADABLE = "Não consegui abrir a foto. Escolha outra.";

export function PinPhotos({
	projectId,
	pin,
	canEdit,
}: {
	projectId: string;
	pin: Pin;
	canEdit: boolean;
}) {
	const input = useRef<HTMLInputElement>(null);
	const [opened, setOpened] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [adding, setAdding] = useState(false);
	const { add, replace, remove } = usePinPhotoMutations(projectId, pin.id);
	const canDelete = useCanDeletePin(projectId, pin);
	const ordered = [...pin.photos].sort((a, b) => a.position - b.position);
	const viewing = ordered.find(({ id }) => id === opened);

	async function pick(files: File[]) {
		setError(null);
		setAdding(true);
		try {
			const room = MAX_PHOTOS - pin.photos.length;
			let first: string | undefined;
			for (const file of files.slice(0, Math.max(room, 0))) {
				const image = await reduceImage(file);
				const id = uuidV7();
				await add.mutateAsync({
					id,
					fileId: uuidV7(),
					thumbnailId: uuidV7(),
					image,
				});
				first ??= id;
			}
			if (first) setOpened(first);
		} catch (err) {
			setError(
				err instanceof ImageUnreadableError ? ADD_UNREADABLE : ADD_FAILED,
			);
		} finally {
			setAdding(false);
		}
	}

	if (!ordered.length && !canEdit) return null;
	return (
		<div className="grid gap-(--space-2)">
			<ul className="flex gap-(--space-2)" aria-label="Fotos">
				{ordered.map((photo) => (
					<li key={photo.id}>
						<button
							type="button"
							className="rounded-lg"
							onClick={() => setOpened(photo.id)}
						>
							<img
								src={fileUrl(photo.thumbnailId)}
								alt={`Foto ${photo.position + 1}`}
								className="size-20 rounded-lg bg-muted object-cover"
							/>
						</button>
					</li>
				))}
				{canEdit && ordered.length < MAX_PHOTOS && (
					<li>
						<Button
							type="button"
							variant="outline"
							disabled={adding}
							className="size-20 flex-col gap-0.5 border-dashed"
							onClick={() => input.current?.click()}
						>
							<Camera aria-hidden />
							{adding ? "Incluindo" : "Foto"}
						</Button>
					</li>
				)}
			</ul>
			<input
				ref={input}
				type="file"
				accept="image/*"
				multiple
				hidden
				data-testid="photo-input"
				onChange={(e) => {
					const files = Array.from(e.target.files ?? []);
					e.target.value = "";
					void pick(files);
				}}
			/>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
			{viewing && (
				<PhotoViewer
					position={viewing.position + 1}
					total={ordered.length}
					src={fileUrl(viewing.fileId)}
					loadSource={() => loadPhoto(viewing.fileId)}
					onDone={() => setOpened(null)}
					{...(canEdit && {
						onEdited: async (image) => {
							await replace.mutateAsync({ photoId: viewing.id, image });
						},
					})}
					{...(canEdit &&
						canDelete &&
						ordered.length > 1 && {
							onDelete: async () => {
								await remove.mutateAsync(viewing.id);
								setOpened(null);
							},
						})}
				/>
			)}
		</div>
	);
}
