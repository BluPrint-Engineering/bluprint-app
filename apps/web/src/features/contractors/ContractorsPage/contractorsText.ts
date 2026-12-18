import { CONTRACTOR_NAME_MAX_LENGTH, sameRoomName } from "@bluprint/shared";

export const TITLE = "Empresas da obra";
export const NEW_CONTRACTOR = "Nova empresa";
export const EDIT_CONTRACTOR = "Editar empresa";
export const LOCKED =
	"A obra foi entregue: as empresas não podem mais ser alteradas.";
export const DEACTIVATED_HELP = [
	"Não aparecem na lista de pin novo.",
	"Os pins delas continuam com elas.",
];
export const LEAVES_NEW_PINS = "Sai da lista de pin novo.";
export const SAVE_FAILED =
	"Não foi possível salvar a empresa.\nConfira sua conexão e tente de novo.";
export const DEACTIVATE_FAILED =
	"Não foi possível desativar a empresa.\nConfira sua conexão e tente de novo.";
export const NAME_TAKEN_ON_SERVER = "Esse nome já existe nesta obra.";

export const actionsLabel = (name: string) => `Ações de ${name}`;
export const deactivateTitle = (name: string) => `Desativar ${name}?`;
export const createdText = (name: string) => `${name} entrou na obra.`;
export const SAVED_TEXT = "Empresa salva.";
export const deactivatedText = (name: string) => `${name} desativada.`;
export const reactivatedText = (name: string) =>
	`${name} voltou para a lista de pin novo.`;
export const reactivateFailedText = (name: string) =>
	`Não foi possível reativar ${name}.\nConfira sua conexão e tente de novo.`;

export function pendingText(count: number): string {
	if (count === 0) return "nenhum pendente";
	return `${count} ${count === 1 ? "pendente" : "pendentes"}`;
}

export function pendingStayText(count: number): string {
	return count === 1
		? "1 pendente continua com ela."
		: `${count} pendentes continuam com ela.`;
}

export function contractorCountText(count: number): string {
	return count === 1 ? "1 empresa" : `${count} empresas`;
}

export function nameError(
	name: string,
	others: readonly { name: string }[],
): string | undefined {
	const trimmed = name.trim();
	if (trimmed === "") return "Escreva o nome da empresa.";
	if (trimmed.length > CONTRACTOR_NAME_MAX_LENGTH) {
		return `Use até ${CONTRACTOR_NAME_MAX_LENGTH} caracteres.`;
	}
	const existing = others.find((other) => sameRoomName(other.name, trimmed));
	return existing ? `${existing.name} já existe nesta obra.` : undefined;
}
