import { type PageArea, WHOLE_PAGE } from "../../pdf/pageArea";
import { PAGE_LONG_SIDE } from "../../pdf/pdfFile";
import { cropImage } from "../Crop/cropImage";
import type { OpenedFile } from "../file/openedFile";

export async function planImage(
	opened: OpenedFile,
	page: number | null,
	crop: PageArea | null,
	signal: AbortSignal,
): Promise<Blob> {
	if (opened.kind === "image") {
		if (!crop) return opened.file;
		const drawn = await cropImage(opened.file, opened.image.url, crop, signal);
		return drawn.blob;
	}
	if (page === null) throw new Error("A PDF page is required");
	const drawn = await opened.pdf.renderArea(
		page,
		crop ?? WHOLE_PAGE,
		PAGE_LONG_SIDE,
		signal,
	);
	return drawn.blob;
}
