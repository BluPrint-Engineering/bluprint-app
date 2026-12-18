import { Spinner } from "@/components/ui/spinner";
import type { CropRect } from "@/features/files/editImage";
import { CropFrame } from "./CropFrame";

export function ViewerStage({
	src,
	cropping,
	crop,
	busy,
	onCrop,
}: {
	src: string;
	cropping: boolean;
	crop: CropRect;
	busy: boolean;
	onCrop: (rect: CropRect) => void;
}) {
	return (
		<div className="flex min-h-0 items-center justify-center">
			<div className="relative w-fit">
				<img
					src={src}
					alt="Imagem ampliada"
					className="block max-h-[60dvh] max-w-full object-contain"
				/>
				{cropping && <CropFrame rect={crop} onChange={onCrop} />}
				{busy && (
					<div
						role="status"
						aria-label="Salvando a foto"
						className="absolute inset-0 flex items-center justify-center bg-overlay"
					>
						<Spinner />
					</div>
				)}
			</div>
		</div>
	);
}
