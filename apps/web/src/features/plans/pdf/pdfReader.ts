import {
	GlobalWorkerOptions,
	getDocument,
	PasswordException,
	type PDFDocumentProxy,
	VerbosityLevel,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { BundledBinaryData } from "./bundledData";
import { pageTitles } from "./pageTitles";
import { type PdfFile, PdfOpenError, type RenderedPage } from "./pdfFile";

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("The canvas gave no PNG")),
			"image/png",
		);
	});
}

async function renderPage(
	doc: PDFDocumentProxy,
	pageNumber: number,
	longSide: number,
	signal?: AbortSignal,
): Promise<RenderedPage> {
	const page = await doc.getPage(pageNumber);
	const natural = page.getViewport({ scale: 1 });
	const viewport = page.getViewport({
		scale: longSide / Math.max(natural.width, natural.height),
	});
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(viewport.width);
	canvas.height = Math.round(viewport.height);
	const task = page.render({ canvas, viewport });
	const cancel = () => task.cancel();
	signal?.addEventListener("abort", cancel, { once: true });
	try {
		await task.promise;
		const blob = await toPng(canvas);
		return { blob, width: canvas.width, height: canvas.height };
	} finally {
		signal?.removeEventListener("abort", cancel);
		// iOS Safari keeps a canvas's pixels until collected; a zero size frees them now.
		canvas.width = 0;
		canvas.height = 0;
		page.cleanup();
	}
}

export async function readPdf(file: Blob): Promise<PdfFile> {
	GlobalWorkerOptions.workerSrc = workerUrl;
	const data = new Uint8Array(await file.arrayBuffer());
	const task = getDocument({
		data,
		verbosity: VerbosityLevel.ERRORS,
		useWorkerFetch: false,
		BinaryDataFactory: BundledBinaryData,
	});
	let doc: PDFDocumentProxy;
	try {
		doc = await task.promise;
	} catch (error) {
		void task.destroy();
		throw new PdfOpenError(
			error instanceof PasswordException ? "password" : "unreadable",
		);
	}
	const titles = await pageTitles(doc);
	return {
		pageCount: doc.numPages,
		titles,
		renderPage: (pageNumber, longSide, signal) =>
			renderPage(doc, pageNumber, longSide, signal),
		destroy: () => void task.destroy(),
	};
}
