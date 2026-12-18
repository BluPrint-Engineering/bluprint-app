import { RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PinPhoto } from "../PhotoField/PhotoField";
import { useBlobUrl } from "../PhotoViewer/useBlobUrl";

export function UnsavedPhoto({
	photo,
	disabled,
	onRetry,
	onDiscard,
}: {
	photo: PinPhoto;
	disabled: boolean;
	onRetry: () => void;
	onDiscard: () => void;
}) {
	const src = useBlobUrl(photo.image?.thumbnail);
	return (
		<div className="relative size-20">
			<img
				src={src}
				alt="Foto ainda não salva"
				className="size-20 rounded-lg bg-muted object-cover opacity-60"
			/>
			<Button
				type="button"
				variant="secondary"
				size="icon"
				aria-label="Tentar de novo"
				disabled={disabled}
				className="absolute bottom-0 left-1/2 -translate-x-1/2"
				onClick={onRetry}
			>
				<RotateCw aria-hidden />
			</Button>
			<Button
				type="button"
				size="icon"
				variant="ghost"
				aria-label="Descartar foto não salva"
				disabled={disabled}
				className="absolute top-0.5 right-0.5 size-7 rounded-full bg-black/60 text-white after:absolute after:-inset-1 hover:bg-black/70 hover:text-white"
				onClick={onDiscard}
			>
				<X aria-hidden />
			</Button>
		</div>
	);
}
