import {
	openPdf,
	type PdfFile,
	PdfOpenError,
	type PdfProblem,
} from "../../pdf/pdfFile";
import type { PlanFileKind, PlanFileProblem } from "./planFile";

export type OpenedImage = { url: string; width: number; height: number };

export type OpenedFile =
	| { kind: "pdf"; file: File; pdf: PdfFile }
	| { kind: "image"; file: File; image: OpenedImage };

export type UploadProblem =
	| PlanFileProblem
	| { kind: "pdf"; problem: PdfProblem }
	| { kind: "image" };

export type OpenResult =
	| { ok: true; opened: OpenedFile }
	| { ok: false; problem: UploadProblem };

async function openImage(file: File): Promise<OpenedImage | null> {
	const url = URL.createObjectURL(file);
	const image = new Image();
	image.src = url;
	try {
		await image.decode();
	} catch {
		URL.revokeObjectURL(url);
		return null;
	}
	return { url, width: image.naturalWidth, height: image.naturalHeight };
}

export async function openPlanFile(
	file: File,
	kind: PlanFileKind,
): Promise<OpenResult> {
	if (kind === "image") {
		const image = await openImage(file);
		return image
			? { ok: true, opened: { kind, file, image } }
			: { ok: false, problem: { kind: "image" } };
	}
	try {
		return { ok: true, opened: { kind, file, pdf: await openPdf(file) } };
	} catch (error) {
		const problem =
			error instanceof PdfOpenError ? error.problem : "unreadable";
		return { ok: false, problem: { kind: "pdf", problem } };
	}
}

export function closeOpenedFile(opened: OpenedFile): void {
	if (opened.kind === "pdf") opened.pdf.destroy();
	else URL.revokeObjectURL(opened.image.url);
}
