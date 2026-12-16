import { CircleAlert, Crop, Maximize, Scan } from "lucide-react";
import { type RefObject, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export type WholeLabel = "Página inteira" | "Imagem inteira";

export function CropButton({
	cropping,
	whole,
	onClick,
}: {
	cropping: boolean;
	whole: WholeLabel;
	onClick: () => void;
}) {
	return (
		<div className="absolute bottom-2 left-2 rounded-lg bg-card p-1 shadow-md">
			<Button
				type="button"
				variant="ghost"
				className="h-11 gap-(--space-2) px-(--space-3) @max-[18rem]/plan:w-11 @max-[18rem]/plan:px-0"
				onClick={onClick}
			>
				{cropping ? (
					<Maximize aria-hidden="true" />
				) : (
					<Crop aria-hidden="true" />
				)}
				<span className="@max-[18rem]/plan:sr-only">
					{cropping ? whole : "Recortar"}
				</span>
			</Button>
		</div>
	);
}

const PILL =
	"pointer-events-none absolute top-2 left-2 flex max-w-[calc(100%-var(--space-4))] items-center gap-(--space-2) rounded-full bg-card px-(--space-3) py-1.5 text-sm shadow-md";

export function CropHint({ area }: { area: RefObject<HTMLElement | null> }) {
	const [shown, setShown] = useState(true);
	useEffect(() => {
		const element = area.current;
		if (!element) return;
		const hide = () => setShown(false);
		element.addEventListener("pointerdown", hide, {
			capture: true,
			once: true,
		});
		return () => element.removeEventListener("pointerdown", hide, true);
	}, [area]);
	if (!shown) return null;
	return (
		<p role="status" className={PILL}>
			<Scan className="size-4 shrink-0" aria-hidden="true" />
			Arraste os cantos até a unidade
		</p>
	);
}

export function CropFailed() {
	return (
		<p role="alert" className={`${PILL} text-destructive`}>
			<CircleAlert className="size-4 shrink-0" aria-hidden="true" />
			Não deu para recortar. Mova um canto para tentar de novo.
		</p>
	);
}
