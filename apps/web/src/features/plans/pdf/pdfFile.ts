import type { PageArea } from "./pageArea";

export const PAGE_LONG_SIDE = 4096;
export const THUMBNAIL_LONG_SIDE = 400;

export type RenderedPage = { blob: Blob; width: number; height: number };

export interface PdfFile {
	pageCount: number;
	titles: readonly (string | null)[];
	renderPage(
		pageNumber: number,
		longSide: number,
		signal?: AbortSignal,
	): Promise<RenderedPage>;
	renderArea(
		pageNumber: number,
		area: PageArea,
		longSide: number,
		signal?: AbortSignal,
	): Promise<RenderedPage>;
	destroy(): void;
}

export type PdfProblem = "password" | "unreadable" | "reader";

export class PdfOpenError extends Error {
	constructor(readonly problem: PdfProblem) {
		super(`The PDF could not be opened: ${problem}`);
		this.name = "PdfOpenError";
	}
}

export async function openPdf(file: Blob): Promise<PdfFile> {
	let reader: typeof import("./pdfReader");
	try {
		reader = await import("./pdfReader");
	} catch {
		throw new PdfOpenError("reader");
	}
	return reader.readPdf(file);
}
