import { MAX_TEAM_ADDITION_PEOPLE } from "@bluprint/shared";
import { peopleCountText } from "@/utils/peopleCountText";
import type { TeamAdditionRefusal } from "../api";

export const ADD_PEOPLE = "Adicionar pessoas";
export const PEOPLE = "Pessoas";
export const PROJECTS = "Obras";
export const SEARCH_PLACEHOLDER = "Buscar por nome";
export const RESULTS_LABEL = "Pessoas da construtora";
export const CHOSEN_LABEL = "Pessoas escolhidas";
export const ON_PROJECT_ALREADY = "Já na obra";
export const ADMIN = "Admin";
export const SEARCHING = "Buscando…";
export const SEARCH_FAILED =
	"Não foi possível buscar. Confira sua conexão e tente de novo.";
export const NOBODY = "Ninguém com esse nome";
export const NOBODY_DETAIL = "A busca só mostra quem é da construtora.";
export const TOO_MANY = `Envie até ${MAX_TEAM_ADDITION_PEOPLE} pessoas por vez.`;
export const NO_PROJECT = "Marque ao menos uma obra.";
export const PROJECTS_LOADING = "Carregando obras";
export const PROJECTS_FAILED =
	"Não foi possível carregar as obras. Confira sua conexão e tente de novo.";
export const ADDING = "Adicionando…";
export const RETRY = "Tentar de novo";
export const ADD_FAILED = "Não foi possível adicionar";
export const ADD_FAILED_DETAIL = "Confira sua conexão e tente de novo.";

export const PEOPLE_HELP = {
	admin: "Quem já está na construtora aparece pelo nome e entra direto.",
	manager:
		"Quem já está na construtora aparece pelo nome e entra direto, como assistente.",
};
export const PROJECTS_HELP = {
	admin: "Cada pessoa entra em todas as obras marcadas.",
	manager: "Aparecem as obras em que você é gerente.",
};

export const REFUSAL_TEXT: Record<TeamAdditionRefusal, string> = {
	"project-delivered":
		"Uma das obras já foi entregue. Atualize a lista de obras.",
	"project-gone": "Uma das obras não existe mais. Atualize a lista de obras.",
	"person-gone": "Uma das pessoas não está mais na construtora.",
	"person-admin": "Uma das pessoas agora é admin e já está em todas as obras.",
	forbidden: "Você não pode mais adicionar pessoas a estas obras.",
};

export const submitText = (count: number) =>
	count === 0 ? ADD_PEOPLE : `Adicionar ${peopleCountText(count)}`;

export const addedText = (count: number) =>
	count === 1 ? "1 pessoa adicionada" : `${count} pessoas adicionadas`;

export const roleOfLabel = (name: string) => `Papel de ${name}`;
export const removeLabel = (name: string) => `Tirar ${name}`;
