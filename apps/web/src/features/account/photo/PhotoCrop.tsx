import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Slider } from "@/components/ui/slider";
import {
	type Crop,
	centredCrop,
	type ImageSize,
	MAX_ZOOM,
	MIN_ZOOM,
	zoomCrop,
	zoomOf,
} from "./cropGeometry";
import { useCropDrag } from "./useCropDrag";

interface PhotoCropProps {
	src: string;
	/** The chosen square, in pixels of the original image. Nothing is resized or sent here. */
	onChange: (crop: Crop) => void;
}

export function PhotoCrop({ src, onChange }: PhotoCropProps) {
	const hole = useRef<HTMLDivElement>(null);
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;
	const [image, setImage] = useState<ImageSize | null>(null);
	const [crop, setCrop] = useState<Crop | null>(null);

	useEffect(() => {
		if (crop) onChangeRef.current(crop);
	}, [crop]);

	function handleLoad(event: React.SyntheticEvent<HTMLImageElement>) {
		const size = {
			width: event.currentTarget.naturalWidth,
			height: event.currentTarget.naturalHeight,
		};
		setImage(size);
		setCrop(centredCrop(size));
	}

	const dragHandlers = useCropDrag(hole, image, crop, setCrop);

	return (
		<div className="flex w-full max-w-80 flex-col items-center gap-(--space-3)">
			<div
				ref={hole}
				data-testid="crop-area"
				{...dragHandlers}
				className="relative aspect-square w-full cursor-grab touch-none overflow-hidden rounded-lg bg-secondary select-none active:cursor-grabbing"
			>
				<img
					src={src}
					alt=""
					draggable={false}
					onLoad={handleLoad}
					className="pointer-events-none absolute max-w-none"
					style={
						image && crop
							? {
									width: `${(image.width / crop.size) * 100}%`,
									left: `${(-crop.x / crop.size) * 100}%`,
									top: `${(-crop.y / crop.size) * 100}%`,
								}
							: { visibility: "hidden" }
					}
				/>
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_100vmax_var(--overlay)] ring-2 ring-background ring-inset"
				/>
			</div>
			<p className="text-sm text-muted-foreground">Arraste para posicionar</p>
			<div className="flex w-full items-center gap-(--space-2)">
				<Minus
					className="size-5 shrink-0 text-muted-foreground"
					aria-hidden="true"
				/>
				<Slider
					aria-label="Aproximar"
					min={MIN_ZOOM}
					max={MAX_ZOOM}
					step={0.1}
					disabled={!image || !crop}
					value={[image && crop ? zoomOf(image, crop) : MIN_ZOOM]}
					onValueChange={([zoom]) => {
						if (image && crop && zoom !== undefined) {
							setCrop(zoomCrop(image, crop, zoom));
						}
					}}
				/>
				<Plus
					className="size-5 shrink-0 text-muted-foreground"
					aria-hidden="true"
				/>
			</div>
		</div>
	);
}
