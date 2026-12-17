import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
	ImageUnreadableError,
	type ReducedImage,
	reduceImage,
} from "@/features/files/reduceImage";
import { uuidV7 } from "@/lib/uuidV7";

export const MAX_PHOTOS = 3;

export type PinPhoto = ReducedImage & { id: string };

type Props = {
	value: PinPhoto[];
	onChange: (photos: PinPhoto[]) => void;
	max?: number;
	disabled?: boolean;
	onBusyChange?: (busy: boolean) => void;
};

function useThumbnailUrls(photos: PinPhoto[]) {
	const [urls, setUrls] = useState<string[]>([]);
	useEffect(() => {
		const created = photos.map((p) => URL.createObjectURL(p.thumbnail));
		setUrls(created);
		return () => {
			for (const url of created) URL.revokeObjectURL(url);
		};
	}, [photos]);
	return urls;
}

export function PhotoField({
	value,
	onChange,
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
	const urls = useThumbnailUrls(value);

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
				added.push({ id: uuidV7(), ...(await reduceImage(file)) });
			} catch (err) {
				if (!(err instanceof ImageUnreadableError)) throw err;
				message = "Não consegui abrir uma das fotos. Escolha outra.";
			}
		}
		setBusy(false);
		setError(message);
		if (added.length) onChange([...latest.current, ...added].slice(0, max));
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
					<div key={photo.id} className="relative size-19 shrink-0">
						<img
							src={urls[i]}
							alt={`Foto ${i + 1}`}
							className="size-full rounded-lg object-cover"
						/>
						<Button
							type="button"
							size="icon"
							variant="ghost"
							aria-label={`Tirar foto ${i + 1}`}
							disabled={disabled}
							className="absolute top-0.5 right-0.5 size-7 rounded-full bg-black/60 after:absolute after:-inset-2 text-white hover:bg-black/70 hover:text-white"
							onClick={() => onChange(value.filter((p) => p.id !== photo.id))}
						>
							<X aria-hidden />
						</Button>
					</div>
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
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}
