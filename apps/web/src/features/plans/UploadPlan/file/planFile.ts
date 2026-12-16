export const PLAN_FILE_MAX_MB = 50;
const BYTES_PER_MB = 1_000_000;
export const PLAN_FILE_MAX_BYTES = PLAN_FILE_MAX_MB * BYTES_PER_MB;

const IMAGE_TYPES = ["image/png", "image/jpeg"] as const;
const PDF_TYPE = "application/pdf";
const IMAGE_EXTENSION = /\.(png|jpe?g)$/i;
const PDF_EXTENSION = /\.pdf$/i;
const FIRST_IOS_WITH_PDF = 18;

export type PlanFileKind = "pdf" | "image";

export type PlanFileProblem =
	| { kind: "type"; pdfAllowed: boolean }
	| { kind: "size"; bytes: number };

export type PlanFileCheck =
	| { ok: true; kind: PlanFileKind }
	| { ok: false; problem: PlanFileProblem };

function isImageType(type: string): boolean {
	return IMAGE_TYPES.some((accepted) => accepted === type);
}

function kindOf(file: File): PlanFileKind | null {
	if (file.type === PDF_TYPE) return "pdf";
	if (isImageType(file.type)) return "image";
	if (file.type !== "") return null;
	if (PDF_EXTENSION.test(file.name)) return "pdf";
	if (IMAGE_EXTENSION.test(file.name)) return "image";
	return null;
}

export function checkPlanFile(file: File, pdfAllowed: boolean): PlanFileCheck {
	const kind = kindOf(file);
	if (!kind || (kind === "pdf" && !pdfAllowed)) {
		return { ok: false, problem: { kind: "type", pdfAllowed } };
	}
	if (file.size > PLAN_FILE_MAX_BYTES) {
		return { ok: false, problem: { kind: "size", bytes: file.size } };
	}
	return { ok: true, kind };
}

export function planFileAccept(pdfAllowed: boolean): string {
	return (pdfAllowed ? [...IMAGE_TYPES, PDF_TYPE] : IMAGE_TYPES).join(",");
}

// Every browser on iOS runs WebKit, so the OS version in the user agent decides; pdf.js 6 needs Safari 18.
export function readsPdf(userAgent: string): boolean {
	const ios = /\b(?:iPhone|iPad|iPod)\b.*?\bOS (\d+)_/.exec(userAgent);
	return !ios || Number(ios[1]) >= FIRST_IOS_WITH_PDF;
}

export function formatMegabytes(bytes: number): string {
	const tenths = Math.ceil((bytes * 10) / BYTES_PER_MB) / 10;
	return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(
		tenths,
	);
}
