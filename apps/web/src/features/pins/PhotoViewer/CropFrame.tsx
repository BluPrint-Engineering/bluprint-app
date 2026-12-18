import { useRef } from "react";
import { CORNERS, type Corner } from "@/features/files/crop/cropCorners";
import { useCropDrag } from "@/features/files/crop/useCropDrag";
import type { CropRect } from "@/features/files/editImage";

const CORNER_AT: Record<Corner, { x: 0 | 1; y: 0 | 1 }> = {
	"top-left": { x: 0, y: 0 },
	"top-right": { x: 1, y: 0 },
	"bottom-right": { x: 1, y: 1 },
	"bottom-left": { x: 0, y: 1 },
};

const LABEL: Record<Corner, string> = {
	"top-left": "superior esquerdo",
	"top-right": "superior direito",
	"bottom-right": "inferior direito",
	"bottom-left": "inferior esquerdo",
};

const percent = (fraction: number) => `${fraction * 100}%`;

export function CropFrame({
	rect,
	onChange,
}: {
	rect: CropRect;
	onChange: (rect: CropRect) => void;
}) {
	const frame = useRef<HTMLDivElement>(null);
	const grab = useCropDrag(frame, rect, onChange);
	return (
		<div ref={frame} className="pointer-events-none absolute inset-0">
			<div className="absolute inset-0 overflow-hidden">
				<div
					data-testid="crop-frame"
					className="absolute border-2 border-primary"
					style={{
						left: percent(rect.x),
						top: percent(rect.y),
						width: percent(rect.width),
						height: percent(rect.height),
						boxShadow: "0 0 0 9999px var(--overlay)",
					}}
				/>
			</div>
			{CORNERS.map((corner) => (
				<button
					key={corner}
					type="button"
					aria-label={`Ajustar o canto ${LABEL[corner]} do recorte`}
					className="pointer-events-auto absolute grid size-11 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center"
					style={{
						left: percent(rect.x + rect.width * CORNER_AT[corner].x),
						top: percent(rect.y + rect.height * CORNER_AT[corner].y),
					}}
					onPointerDown={grab(corner)}
				>
					<span className="size-4 rounded-[4px] bg-background shadow-[0_0_0_2px_var(--primary)]" />
				</button>
			))}
		</div>
	);
}
