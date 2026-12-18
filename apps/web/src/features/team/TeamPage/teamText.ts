import type { EffectiveRole } from "@bluprint/shared";
import { firstName } from "@/utils/firstName";

export const ROLE_NAMES: Record<EffectiveRole, string> = {
	manager: "Gerente",
	assistant: "Assistente",
};
export const ADMIN_LINE = "Admin · todas as obras";
export const YOU = "Você";
export const ON_PROJECT = "Na obra";
export const TEAM_HELP =
	"Só o admin e o gerente da obra mudam a equipe.\nO admin da construtora vê todas as obras.";
export const NO_NAME_MATCH = "Ninguém com esse nome.";
export const NO_ROLE_MATCH = "Ninguém com esse papel.";
export const REMOVE = "Remover da obra";
export const UNDO = "Desfazer";
export const LOAD_FAILED = "Não foi possível carregar a equipe";

export const DELIVERED_TEXT = "Esta obra já foi entregue.";
export const FORBIDDEN_TEXT = "Você não pode mais mudar esta equipe.";
export const CHANGED_TEXT = "A equipe mudou.\nConfira a lista.";
export const SAVE_FAILED =
	"Não foi possível salvar.\nConfira sua conexão e tente de novo.";

export const roleChangedText = (name: string, role: EffectiveRole) =>
	`${firstName(name)} agora é ${ROLE_NAMES[role]} nesta obra`;
export const removedText = (name: string) => `${firstName(name)} saiu da obra`;
export const actionsLabel = (name: string) => `Ações de ${name}`;
