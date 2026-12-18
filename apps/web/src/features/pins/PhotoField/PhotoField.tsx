import { Camera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { fileUrl } from "@/features/files/fileUrl";
import {
	ImageUnreadableError,
	type ReducedImage,
	reduceImage,
} from "@/features/files/reduceImage";
import { uuidV7 } from "@/lib/uuidV7";
import { DraftViewer } from "./DraftViewer";
import { PhotoThumb } from "./PhotoThumb";

export const MAX_PHOTOS = 3;
export const PHOTO_MISSING = "Uma foto não chegou ao servidor.\nTire de novo.";

export type PinPhoto = {
	id: string;
	fileId: string;
	thumbnailId: string;
	image: ReducedImage | null;
};

type Props = {
	value: PinPhoto[];
	onChange: (photos: PinPhoto[]) => void;
	onAdd?: (photos: PinPhoto[]) => void;
	max?: number;
	disabled?: boolean;
	onBusyChange?: (busy: boolean) => void;
};

function useThumbnailUrls(photos: PinPhoto[]) {
	const [urls, setUrls] = useState(new Map<string, string>());
	useEffect(() => {
		const created = new Map(
			photos.flatMap(({ id, image }) =>
				image ? [[id, URL.createObjectURL(image.thumbnail)] as const] : [],
			),
		);
		setUrls(created);
		return () => {
			for (const url of created.values()) URL.revokeObjectURL(url);
		};
	}, [photos]);
	return ({ id, image, thumbnailId }: PinPhoto) =>
		image ? urls.get(id) : fileUrl(thumbnailId);
}

export function PhotoField({
	value,
	onChange,
	onAdd,
	max = MAX_PHOTOS,
	disabled = false,
	onBusyChange,
}: Props) {
	const input = useRef<HTMLInputElement>(null);
	const latest = useRef(value);
	latest.current = value;
	const [busy, setBusyState] = useState(false);
	const setBusy = (next: boolean) => {
		setBusyState(next);
		onBusyChange?.(next);
	};
	const [error, setError] = useState<string | null>(null);
	const [opened, setOpened] = useState<string | null>(null);
	const viewing = value.find(({ id }) => id === opened);
	const thumbnailOf = useThumbnailUrls(value);

	async function pick(files: File[]) {
		setError(null);
		const room = max - latest.current.length;
		const chosen = files.slice(0, Math.max(room, 0));
		let message =
			files.length > chosen.length ? `Cabem só ${max} fotos.` : null;
		setBusy(true);
		const added: PinPhoto[] = [];
		for (const file of chosen) {
			try {
				added.push({
					id: uuidV7(),
					fileId: uuidV7(),
					thumbnailId: uuidV7(),
					image: await reduceImage(file),
				});
			} catch (err) {
				if (!(err instanceof ImageUnreadableError)) throw err;
				message = "Não consegui abrir uma das fotos.\nEscolha outra.";
			}
		}
		setBusy(false);
		setError(message);
		if (!added.length) return;
		onChange([...latest.current, ...added].slice(0, max));
		onAdd?.(added);
		setOpened(added[0]?.id ?? null);
	}

	function lose(photoId: string) {
		setError(PHOTO_MISSING);
		onChange(latest.current.filter(({ id }) => id !== photoId));
	}

	return (
		<div className="flex flex-col gap-(--space-2)">
			<div className="flex items-center justify-between">
				<Label htmlFor="pin-photos">Fotos</Label>
				<span className="text-sm text-muted-foreground">
					{value.length} de {max}
				</span>
			</div>
			<div className="flex gap-(--space-2)">
				{value.map((photo, i) => (
					<PhotoThumb
						key={photo.id}
						src={thumbnailOf(photo)}
						position={i + 1}
						disabled={disabled}
						onOpen={() => setOpened(photo.id)}
						onRemove={() => onChange(value.filter((p) => p.id !== photo.id))}
						{...(!photo.image && { onMissing: () => lose(photo.id) })}
					/>
				))}
				{value.length < max && (
					<Button
						type="button"
						variant="outline"
						disabled={busy || disabled}
						className="size-19 flex-col gap-0.5 border-dashed"
						onClick={() => input.current?.click()}
					>
						<Camera aria-hidden />
						{busy ? "Preparando" : "Foto"}
					</Button>
				)}
			</div>
			<input
				ref={input}
				id="pin-photos"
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
			{viewing && (
				<DraftViewer
					photo={viewing}
					getPhotos={() => latest.current}
					onChange={onChange}
					onAdd={onAdd}
					onOpen={setOpened}
				/>
			)}
			{error && (
				<p role="alert" className="text-sm text-destructive">
					<TextLines>{error}</TextLines>
				</p>
			)}
		</div>
	);
}
