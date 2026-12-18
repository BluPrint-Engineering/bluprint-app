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
	const [hinted, setHinted] = useState(true);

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

	const dragHandlers = useCropDrag(hole, image, crop, setCrop, () =>
		setHinted(false),
	);

	return (
		<div className="flex w-full flex-col items-center gap-(--space-4) [--hole:0.838] md:[--hole:0.694]">
			<div
				data-testid="crop-area"
				{...dragHandlers}
				className="relative aspect-square w-full max-w-[358px] cursor-grab touch-none overflow-hidden rounded-lg bg-secondary select-none active:cursor-grabbing md:max-w-[432px]"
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
									width: `calc(var(--hole) * ${(image.width / crop.size) * 100}%)`,
									left: `calc((1 - var(--hole)) / 2 * 100% - var(--hole) * ${(crop.x / crop.size) * 100}%)`,
									top: `calc((1 - var(--hole)) / 2 * 100% - var(--hole) * ${(crop.y / crop.size) * 100}%)`,
								}
							: { visibility: "hidden" }
					}
				/>
				<div
					ref={hole}
					data-testid="crop-hole"
					aria-hidden="true"
					className="pointer-events-none absolute top-[calc((1-var(--hole))/2*100%)] left-[calc((1-var(--hole))/2*100%)] size-[calc(var(--hole)*100%)] rounded-full shadow-[0_0_0_999px_var(--overlay)] outline-2 outline-background dark:outline-foreground"
				/>
				<span
					data-hidden={!hinted}
					className="pointer-events-none absolute bottom-(--space-3) left-1/2 -translate-x-1/2 rounded-full bg-overlay px-(--space-3) py-(--space-1) text-sm whitespace-nowrap text-background transition-opacity duration-(--duration-slow) data-[hidden=true]:opacity-0 dark:text-foreground"
				>
					Arraste para posicionar
				</span>
			</div>
			<div className="flex w-full max-w-[358px] items-center gap-(--space-3) md:max-w-[432px]">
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
