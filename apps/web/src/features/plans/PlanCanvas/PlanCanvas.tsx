import { Maximize, Minus, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { Button } from "@/components/ui/button";
import {
	type Fraction,
	MAX_SCALE,
	markerSize,
	nearestMarker,
	type PlanMarker,
	tapToFraction,
} from "./geometry";
import { PlanMarkerPin } from "./PlanMarkerPin";

interface PlanCanvasProps {
	imageUrl: string;
	imageAlt: string;
	markers: readonly PlanMarker[];
	selectedId?: string | null;
	onPlanTap?: (fraction: Fraction) => void;
	onMarkerSelect?: (id: string) => void;
}

export function PlanCanvas({
	imageUrl,
	imageAlt,
	markers,
	selectedId = null,
	onPlanTap,
	onMarkerSelect,
}: PlanCanvasProps) {
	const [scale, setScale] = useState(1);
	const imageBox = useRef<HTMLDivElement>(null);
	const panned = useRef(false);
	const size = markerSize(scale);

	function handleClick(event: React.MouseEvent) {
		if (panned.current || !imageBox.current) return;
		const rect = imageBox.current.getBoundingClientRect();
		const tap = { clientX: event.clientX, clientY: event.clientY };
		const near = nearestMarker(markers, tap, rect, size);
		if (near) {
			onMarkerSelect?.(near.id);
			return;
		}
		const fraction = tapToFraction(tap, rect);
		if (fraction) onPlanTap?.(fraction);
	}

	return (
		<div className="relative w-full overflow-hidden bg-muted">
			<TransformWrapper
				minScale={1}
				maxScale={MAX_SCALE}
				doubleClick={{ disabled: true }}
				onTransform={(_, state) => setScale(state.scale)}
				onPanning={() => {
					panned.current = true;
				}}
			>
				{({ zoomIn, zoomOut, resetTransform }) => (
					<>
						<TransformComponent wrapperClass="!w-full" contentClass="!w-full">
							{/* biome-ignore lint/a11y/useKeyWithClickEvents: the pin list is the keyboard path to a pin */}
							{/* biome-ignore lint/a11y/noStaticElementInteractions: a tap on the plan is the pointer gesture */}
							<div
								ref={imageBox}
								className="relative w-full"
								onPointerDownCapture={() => {
									panned.current = false;
								}}
								onClick={handleClick}
							>
								<img
									src={imageUrl}
									alt={imageAlt}
									draggable={false}
									className="block w-full select-none"
								/>
								{markers.map((marker) => (
									<div
										key={marker.id}
										className="pointer-events-none absolute"
										style={{
											left: `${marker.x * 100}%`,
											top: `${marker.y * 100}%`,
											transform: `translate(-50%, -100%) scale(${1 / scale})`,
											transformOrigin: "50% 100%",
										}}
									>
										<PlanMarkerPin
											marker={marker}
											size={size}
											selected={marker.id === selectedId}
										/>
									</div>
								))}
							</div>
						</TransformComponent>
						<div className="absolute right-2 bottom-2 flex flex-col gap-2">
							<Button
								type="button"
								size="icon"
								variant="secondary"
								className="size-11"
								aria-label="Aumentar zoom"
								onClick={() => zoomIn()}
							>
								<Plus />
							</Button>
							<Button
								type="button"
								size="icon"
								variant="secondary"
								className="size-11"
								aria-label="Diminuir zoom"
								onClick={() => zoomOut()}
							>
								<Minus />
							</Button>
							<Button
								type="button"
								size="icon"
								variant="secondary"
								className="size-11"
								aria-label="Ver a planta inteira"
								onClick={() => resetTransform()}
							>
								<Maximize />
							</Button>
						</div>
					</>
				)}
			</TransformWrapper>
		</div>
	);
}
