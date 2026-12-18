import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PhotoThumb({
	src,
	position,
	disabled,
	onOpen,
	onRemove,
	onMissing,
}: {
	src: string | undefined;
	position: number;
	disabled: boolean;
	onOpen: () => void;
	onRemove: () => void;
	onMissing?: () => void;
}) {
	return (
		<div className="relative size-19 shrink-0">
			<button
				type="button"
				disabled={disabled}
				className="size-full rounded-lg"
				onClick={onOpen}
			>
				<img
					src={src}
					alt={`Foto ${position}`}
					className="size-full rounded-lg object-cover"
					{...(onMissing && { onError: onMissing })}
				/>
			</button>
			<Button
				type="button"
				size="icon"
				variant="ghost"
				aria-label={`Tirar foto ${position}`}
				disabled={disabled}
				className="absolute top-0.5 right-0.5 size-7 rounded-full bg-black/60 after:absolute after:-inset-2 text-white hover:bg-black/70 hover:text-white"
				onClick={onRemove}
			>
				<X aria-hidden />
			</Button>
		</div>
	);
}
