import { useMemo } from "react";
import type { PageArea } from "../../pdf/pageArea";
import { PAGE_LONG_SIDE } from "../../pdf/pdfFile";
import type { OpenedFile } from "../file/openedFile";
import type { CropImage } from "./CropBox";
import type { WholeLabel } from "./CropTools";
import { cropImage } from "./cropImage";
import { type DrawCrop, useCropFinal } from "./useCropFinal";

export type CropView = {
	area: PageArea | null;
	whole: WholeLabel;
	image: CropImage | null;
	blob: Blob | null;
	failed: boolean;
	onChange: (area: PageArea | null) => void;
};

export function usePlanCrop(
	opened: OpenedFile | null,
	page: number | null,
	area: PageArea | null,
	onChange: (area: PageArea | null) => void,
): CropView | null {
	const draw = useMemo<DrawCrop | null>(() => {
		if (opened?.kind === "image")
			return (crop, signal) =>
				cropImage(opened.file, opened.image.url, crop, signal);
		if (opened?.kind === "pdf" && page !== null)
			return (crop, signal) =>
				opened.pdf.renderArea(page, crop, PAGE_LONG_SIDE, signal);
		return null;
	}, [opened, page]);
	const final = useCropFinal(draw, area);
	if (!opened) return null;
	const pdf = opened.kind === "pdf";
	return {
		area,
		whole: pdf ? "Página inteira" : "Imagem inteira",
		image:
			final?.kind === "ready"
				? {
						url: final.url,
						alt: pdf ? `Recorte da página ${page}` : "Recorte da imagem",
					}
				: null,
		blob: final?.kind === "ready" ? final.blob : null,
		failed: final?.kind === "failed",
		onChange,
	};
}
