import type { Pin } from "@bluprint/shared";
import { Camera } from "lucide-react";
import { useRef, useState } from "react";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { fileUrl } from "@/features/files/fileUrl";
import { MAX_PHOTOS } from "../PhotoField/PhotoField";
import { SavedPhotoViewer } from "./SavedPhotoViewer";
import { UnsavedPhoto } from "./UnsavedPhoto";
import { useAddPhotos } from "./useAddPhotos";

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
	const { adding, error, unsaved, pick, retry, discard } = useAddPhotos(
		projectId,
		pin,
		setOpened,
	);
	const ordered = [...pin.photos].sort((a, b) => a.position - b.position);
	const viewing = ordered.find(({ id }) => id === opened);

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
				{unsaved.map((photo) => (
					<li key={photo.id}>
						<UnsavedPhoto
							photo={photo}
							disabled={adding}
							onRetry={() => retry(photo)}
							onDiscard={() => discard(photo.id)}
						/>
					</li>
				))}
				{canEdit && ordered.length + unsaved.length < MAX_PHOTOS && (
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
					<TextLines>{error}</TextLines>
				</p>
			)}
			{viewing && (
				<SavedPhotoViewer
					projectId={projectId}
					pin={pin}
					photo={viewing}
					canEdit={canEdit}
					onDone={() => setOpened(null)}
				/>
			)}
		</div>
	);
}
