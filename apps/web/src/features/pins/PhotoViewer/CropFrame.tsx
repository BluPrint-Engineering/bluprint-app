import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import type { CropRect } from "@/features/files/editImage";
import { cn } from "@/lib/utils";
import { type Corner, dragCorner, moveRect } from "./cropRect";

const CORNERS: { corner: Corner; label: string; place: string }[] = [
	{ corner: "nw", label: "canto superior esquerdo", place: "-top-5 -left-5" },
	{ corner: "ne", label: "canto superior direito", place: "-top-5 -right-5" },
	{
		corner: "sw",
		label: "canto inferior esquerdo",
		place: "-bottom-5 -left-5",
	},
	{
		corner: "se",
		label: "canto inferior direito",
		place: "-right-5 -bottom-5",
	},
];

const KEY_STEP = 0.02;
const ARROWS: Record<string, [number, number]> = {
	ArrowLeft: [-KEY_STEP, 0],
	ArrowRight: [KEY_STEP, 0],
	ArrowUp: [0, -KEY_STEP],
	ArrowDown: [0, KEY_STEP],
};

export function CropFrame({
	rect,
	onChange,
}: {
	rect: CropRect;
	onChange: (rect: CropRect) => void;
}) {
	const frame = useRef<HTMLDivElement>(null);
	const start = useRef<{ x: number; y: number; rect: CropRect } | null>(null);

	function begin(event: PointerEvent<HTMLElement>) {
		event.stopPropagation();
		event.currentTarget.setPointerCapture(event.pointerId);
		start.current = { x: event.clientX, y: event.clientY, rect };
	}

	function drag(
		event: PointerEvent<HTMLElement>,
		apply: (from: CropRect, dx: number, dy: number) => CropRect,
	) {
		const origin = start.current;
		const box = frame.current?.parentElement?.getBoundingClientRect();
		if (!origin || !box?.width || !box.height) return;
		onChange(
			apply(
				origin.rect,
				(event.clientX - origin.x) / box.width,
				(event.clientY - origin.y) / box.height,
			),
		);
	}

	function key(
		event: KeyboardEvent,
		apply: (dx: number, dy: number) => CropRect,
	) {
		const step = ARROWS[event.key];
		if (!step) return;
		event.preventDefault();
		onChange(apply(...step));
	}

	return (
		<div
			ref={frame}
			data-testid="crop-frame"
			className="absolute touch-none border-2 border-white shadow-[0_0_0_100vmax_rgb(0_0_0/0.55)]"
			style={{
				left: `${rect.x * 100}%`,
				top: `${rect.y * 100}%`,
				width: `${rect.width * 100}%`,
				height: `${rect.height * 100}%`,
			}}
			onPointerDown={begin}
			onPointerMove={(event) =>
				drag(event, (from, dx, dy) => moveRect(from, dx, dy))
			}
			onPointerUp={() => {
				start.current = null;
			}}
		>
			{CORNERS.map(({ corner, label, place }) => (
				<button
					key={corner}
					type="button"
					aria-label={`Ajustar ${label} do recorte`}
					className={cn(
						"absolute flex size-11 touch-none items-center justify-center",
						place,
					)}
					onPointerDown={begin}
					onPointerMove={(event) => {
						event.stopPropagation();
						drag(event, (from, dx, dy) => dragCorner(from, corner, dx, dy));
					}}
					onPointerUp={(event) => {
						event.stopPropagation();
						start.current = null;
					}}
					onKeyDown={(event) =>
						key(event, (dx, dy) => dragCorner(rect, corner, dx, dy))
					}
				>
					<span className="size-4 rounded-full border-2 border-black bg-white" />
				</button>
			))}
		</div>
	);
}
