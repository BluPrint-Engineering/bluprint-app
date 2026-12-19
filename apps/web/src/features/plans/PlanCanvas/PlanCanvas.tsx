import { Minus, Plus } from "lucide-react";
import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { PinMarker } from "@/components/PinMarker";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
	type Fraction,
	MAX_SCALE,
	markerSize,
	nearestMarker,
	type PlanMarker,
	tapToFraction,
} from "./geometry";

export const NO_PAN_CLASS = "plan-no-pan";

interface PlanCanvasProps {
	imageUrl: string;
	imageAlt: string;
	imageSize?: { width: number; height: number };
	onImageError?: () => void;
	onImageLoad?: () => void;
	className?: string;
	markers: readonly PlanMarker[];
	draft?: PlanMarker | undefined;
	selectedId?: string | null;
	onPlanTap?: (fraction: Fraction) => void;
	onMarkerSelect?: (id: string) => void;
	padding?: CSSProperties["padding"];
	overlay?: (scale: number) => ReactNode;
	children?: ReactNode;
}

function MarkerAt({
	marker,
	scale,
	selected,
}: {
	marker: PlanMarker;
	scale: number;
	selected: boolean;
}) {
	return (
		<div
			className={`pointer-events-none absolute ${selected ? "z-10" : ""}`}
			style={{
				left: `${marker.x * 100}%`,
				top: `${marker.y * 100}%`,
				transform: `translate(-50%, -100%) scale(${1 / scale})`,
				transformOrigin: "50% 100%",
			}}
		>
			<PinMarker
				number={marker.number}
				color={marker.color}
				done={marker.done}
				size={markerSize(scale)}
				selected={selected}
			/>
		</div>
	);
}

export function PlanCanvas({
	imageUrl,
	imageAlt,
	imageSize,
	onImageError,
	onImageLoad,
	className,
	markers,
	draft,
	selectedId = null,
	onPlanTap,
	onMarkerSelect,
	padding,
	overlay,
	children,
}: PlanCanvasProps) {
	const [scale, setScale] = useState(1);
	const imageBox = useRef<HTMLDivElement>(null);
	const size = markerSize(scale);

	function handleClick(event: React.MouseEvent) {
		if (!imageBox.current) return;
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
		<div className={cn("relative w-full overflow-hidden bg-muted", className)}>
			<TransformWrapper
				minScale={1}
				maxScale={MAX_SCALE}
				doubleClick={{ disabled: true }}
				panning={{ excluded: [NO_PAN_CLASS] }}
				onTransform={(_, state) => setScale(state.scale)}
			>
				{({ zoomIn, zoomOut }) => (
					<>
						<TransformComponent wrapperClass="!w-full" contentClass="!w-full">
							<div className="w-full" style={{ padding }}>
								{/* biome-ignore lint/a11y/useKeyWithClickEvents: the pin list is the keyboard path to a pin */}
								{/* biome-ignore lint/a11y/noStaticElementInteractions: a tap on the plan is the pointer gesture */}
								<div
									ref={imageBox}
									className="relative w-full"
									onClick={handleClick}
								>
									<img
										src={imageUrl}
										alt={imageAlt}
										width={imageSize?.width}
										height={imageSize?.height}
										onError={onImageError}
										onLoad={onImageLoad}
										draggable={false}
										className="block h-auto w-full select-none"
									/>
									{markers.map((marker) => (
										<MarkerAt
											key={marker.id}
											marker={marker}
											scale={scale}
											selected={marker.id === selectedId}
										/>
									))}
									{draft && <MarkerAt marker={draft} scale={scale} selected />}
									{overlay?.(scale)}
								</div>
							</div>
						</TransformComponent>
						<div className="absolute right-2 bottom-2 flex gap-1 rounded-lg bg-card p-1 shadow-md">
							<Button
								type="button"
								size="icon"
								variant="ghost"
								className="size-11"
								aria-label="Aproximar"
								disabled={scale >= MAX_SCALE - 0.01}
								onClick={() => zoomIn()}
							>
								<Plus />
							</Button>
							<Button
								type="button"
								size="icon"
								variant="ghost"
								className="size-11"
								aria-label="Afastar"
								disabled={scale <= 1}
								onClick={() => zoomOut()}
							>
								<Minus />
							</Button>
						</div>
						{children}
					</>
				)}
			</TransformWrapper>
		</div>
	);
}
