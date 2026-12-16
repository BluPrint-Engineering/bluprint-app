import type { PlanFileKind } from "../file/planFile";

export type UploadStep = "page" | "preview" | "details";

export const STEP_NAMES: Record<UploadStep, string> = {
	page: "Página",
	preview: "Prévia",
	details: "Detalhes",
};

export function stepsFor(kind: PlanFileKind): readonly UploadStep[] {
	return kind === "pdf"
		? ["page", "preview", "details"]
		: ["preview", "details"];
}
