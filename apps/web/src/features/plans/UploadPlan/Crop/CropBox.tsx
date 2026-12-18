import { useRef } from "react";
import { CORNERS, type Corner } from "@/features/files/crop/cropCorners";
import { useCropDrag } from "@/features/files/crop/useCropDrag";
import { NO_PAN_CLASS } from "../../PlanCanvas/PlanCanvas";
import type { PageArea } from "../../pdf/pageArea";

const CORNER_POINT: Record<Corner, { x: 0 | 1; y: 0 | 1 }> = {
	"top-left": { x: 0, y: 0 },
	"top-right": { x: 1, y: 0 },
	"bottom-right": { x: 1, y: 1 },
	"bottom-left": { x: 0, y: 1 },
};

function percent(fraction: number): string {
	return `${fraction * 100}%`;
}

export type CropImage = { url: string; alt: string };

export function CropBox({
	area,
	zoom,
	image,
	onChange,
}: {
	area: PageArea;
	zoom: number;
	image: CropImage | null;
	onChange: (area: PageArea) => void;
}) {
	const frame = useRef<HTMLDivElement>(null);
	const grab = useCropDrag(frame, area, onChange);
	return (
		<div ref={frame} className="pointer-events-none absolute inset-0">
			<div
				data-testid="crop-box"
				className="absolute"
				style={{
					left: percent(area.x),
					top: percent(area.y),
					width: percent(area.width),
					height: percent(area.height),
					boxShadow: `0 0 0 ${2 / zoom}px var(--primary), 0 0 0 9999px var(--overlay)`,
				}}
			>
				{image && (
					<img
						src={image.url}
						alt={image.alt}
						draggable={false}
						className="block size-full select-none"
					/>
				)}
			</div>
			{CORNERS.map((corner) => {
				const point = CORNER_POINT[corner];
				return (
					<div
						key={corner}
						data-testid={`crop-corner-${corner}`}
						className={`${NO_PAN_CLASS} pointer-events-auto absolute grid size-11 touch-none place-items-center ${point.x === point.y ? "cursor-nwse-resize" : "cursor-nesw-resize"}`}
						style={{
							left: percent(area.x + area.width * point.x),
							top: percent(area.y + area.height * point.y),
							transform: `translate(-50%, -50%) scale(${1 / zoom})`,
						}}
						onPointerDown={grab(corner)}
					>
						<span className="size-4 rounded-[4px] bg-background shadow-[0_0_0_2px_var(--primary)]" />
					</div>
				);
			})}
		</div>
	);
}
