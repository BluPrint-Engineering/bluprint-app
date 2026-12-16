import { useEffect, useState } from "react";
import type { PageArea } from "../../pdf/pageArea";
import type { RenderedPage } from "../../pdf/pdfFile";

export const CROP_SETTLE_MS = 400;

export type DrawCrop = (
	area: PageArea,
	signal: AbortSignal,
) => Promise<RenderedPage>;

type Drawn =
	| ({ kind: "ready"; area: PageArea; url: string } & RenderedPage)
	| { kind: "failed"; area: PageArea };

export type CropFinal = Drawn | { kind: "drawing"; area: PageArea };

export function useCropFinal(
	draw: DrawCrop | null,
	area: PageArea | null,
): CropFinal | null {
	const [drawn, setDrawn] = useState<Drawn | null>(null);

	useEffect(() => {
		if (!draw || !area) return;
		const controller = new AbortController();
		let url: string | null = null;
		const settle = window.setTimeout(() => {
			draw(area, controller.signal).then(
				(page) => {
					if (controller.signal.aborted) return;
					url = URL.createObjectURL(page.blob);
					setDrawn({ kind: "ready", area, url, ...page });
				},
				() => {
					if (!controller.signal.aborted) setDrawn({ kind: "failed", area });
				},
			);
		}, CROP_SETTLE_MS);
		return () => {
			window.clearTimeout(settle);
			controller.abort();
			if (url) URL.revokeObjectURL(url);
			setDrawn(null);
		};
	}, [draw, area]);

	if (!draw || !area) return null;
	return drawn?.area === area ? drawn : { kind: "drawing", area };
}
