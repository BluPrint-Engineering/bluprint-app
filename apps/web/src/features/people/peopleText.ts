import type { DefaultRole } from "@bluprint/shared";
import type { PeopleFailure } from "./api";

export const ROLE_LABELS: Record<DefaultRole, string> = {
	admin: "Admin",
	manager: "Gerente",
	assistant: "Assistente",
};

export const ALL_PROJECTS = "Todas as obras";

export const FAILURE_TEXT: Record<
	Exclude<PeopleFailure, "forbidden">,
	string
> = {
	gone: "Esta pessoa não está mais na construtora.",
	delivered: "Esta obra já foi entregue.",
	changed: "Os dados mudaram.\nConfira a página.",
	failed: "Não foi possível salvar.\nConfira sua conexão e tente de novo.",
};

export function projectCountText(count: number): string {
	if (count === 0) return "sem obra";
	return count === 1 ? "1 obra" : `${count} obras`;
}
