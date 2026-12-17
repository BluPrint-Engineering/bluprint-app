import type { Pin } from "@bluprint/shared";

export function PinPhotos({ photos }: { photos: Pin["photos"] }) {
	if (!photos.length) return null;
	const ordered = [...photos].sort((a, b) => a.position - b.position);
	return (
		<ul className="flex gap-(--space-2)" aria-label="Fotos">
			{ordered.map((photo) => (
				<li key={photo.id}>
					<img
						src={`/api/files/${photo.thumbnailId}`}
						alt={`Foto ${photo.position + 1}`}
						className="size-20 rounded-lg bg-muted object-cover"
					/>
				</li>
			))}
		</ul>
	);
}
