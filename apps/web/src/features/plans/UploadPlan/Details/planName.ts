import { PLAN_NAME_MAX_LENGTH } from "@bluprint/shared";

export type NameSource = "page" | "file";

export type PlanNameSuggestion = {
	name: string;
	source: NameSource;
};

export function fileBase(name: string): string {
	const slash = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
	const base = slash >= 0 ? name.slice(slash + 1) : name;
	const dot = base.lastIndexOf(".");
	return (dot > 0 ? base.slice(0, dot) : base).trim();
}

function clipped(name: string): string {
	return name.trim().slice(0, PLAN_NAME_MAX_LENGTH);
}

export function suggestedPlanName(input: {
	fileName: string;
	pageTitle: string | null;
	page: number | null;
	ready: boolean;
}): PlanNameSuggestion | null {
	if (!input.ready) return null;
	if (input.pageTitle)
		return { name: clipped(input.pageTitle), source: "page" };
	const base = fileBase(input.fileName);
	if (input.page === null) return { name: clipped(base), source: "file" };
	return { name: clipped(`${base}, página ${input.page}`), source: "file" };
}

export function nameHint(source: NameSource | null): string | null {
	if (source === "page") return "Veio do título da página no PDF.";
	if (source === "file") return "Veio do nome do arquivo.";
	return null;
}
