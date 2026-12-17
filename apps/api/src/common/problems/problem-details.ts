import { STATUS_CODES } from "node:http";
import { FieldError, ProblemDetails } from "@bluprint/shared";

export const PROBLEM_JSON = "application/problem+json";

export interface ProblemInit {
	status: number;
	code?: string | undefined;
	detail?: string | undefined;
	instance?: string | undefined;
	errors?: FieldError[] | undefined;
	requested?: number | undefined;
	available?: number | undefined;
	used?: number | undefined;
	projectId?: string | undefined;
	items?: ProblemDetails["items"];
	names?: string[] | undefined;
	ids?: string[] | undefined;
	name?: string | undefined;
	disciplineId?: string | undefined;
	retryAfterSeconds?: number | undefined;
}

export function codeForStatus(status: number): string {
	return (STATUS_CODES[status] ?? "Error")
		.toUpperCase()
		.replace(/[^A-Z0-9]+/g, "_");
}

export function problemDetails({
	status,
	code,
	detail,
	instance,
	errors,
	requested,
	available,
	used,
	projectId,
	items,
	names,
	ids,
	name,
	disciplineId,
	retryAfterSeconds,
}: ProblemInit): ProblemDetails {
	return {
		type: "about:blank",
		title: STATUS_CODES[status] ?? "Error",
		status,
		code: code ?? codeForStatus(status),
		...(detail !== undefined && { detail }),
		...(instance !== undefined && { instance }),
		...(errors !== undefined && { errors }),
		...(requested !== undefined && { requested }),
		...(available !== undefined && { available }),
		...(used !== undefined && { used }),
		...(projectId !== undefined && { projectId }),
		...(items !== undefined && { items }),
		...(names !== undefined && { names }),
		...(ids !== undefined && { ids }),
		...(name !== undefined && { name }),
		...(disciplineId !== undefined && { disciplineId }),
		...(retryAfterSeconds !== undefined && { retryAfterSeconds }),
	};
}

export function instanceOf(url: string): string {
	return url.split("?")[0] ?? url;
}
