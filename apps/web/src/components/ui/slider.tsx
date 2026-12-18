import { Slider as SliderPrimitive } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

function Slider({
	className,
	"aria-label": ariaLabel,
	...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
	return (
		<SliderPrimitive.Root
			data-slot="slider"
			className={cn(
				"relative flex h-(--tap-min) w-full touch-none items-center select-none data-disabled:opacity-50",
				className,
			)}
			{...props}
		>
			<SliderPrimitive.Track
				data-slot="slider-track"
				className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-secondary"
			>
				<SliderPrimitive.Range
					data-slot="slider-range"
					className="absolute h-full bg-primary"
				/>
			</SliderPrimitive.Track>
			<SliderPrimitive.Thumb
				data-slot="slider-thumb"
				aria-label={ariaLabel}
				className="relative block size-5 shrink-0 rounded-full border-2 border-primary bg-background outline-none after:absolute after:-inset-3 focus-visible:shadow-(--shadow-focus) disabled:pointer-events-none"
			/>
		</SliderPrimitive.Root>
	);
}

export { Slider };
