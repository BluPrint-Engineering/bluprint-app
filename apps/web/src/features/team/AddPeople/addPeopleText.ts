import { MAX_TEAM_ADDITION_PEOPLE } from "@bluprint/shared";
import { peopleCountText } from "@/utils/peopleCountText";
import type { TeamAdditionRefusal } from "../api";

export const ADD_PEOPLE = "Adicionar pessoas";
export const PEOPLE = "Pessoas";
export const PROJECTS = "Obras";
export const SEARCH_PLACEHOLDER = "Nome ou e-mail";
export const RESULTS_LABEL = "Pessoas da construtora";
export const CHOSEN_LABEL = "Pessoas escolhidas";
export const ON_PROJECT_ALREADY = "Já na obra";
export const ADMIN = "Admin";
export const SEARCHING = "Buscando…";
export const SEARCH_FAILED = "Não foi possível buscar.";
export const SEARCH_FAILED_DETAIL = "Confira sua conexão e tente de novo.";
export const NOBODY = "Ninguém com esse nome";
export const NOBODY_DETAIL = "A busca só mostra quem é da construtora.";
export const TOO_MANY = `Envie até ${MAX_TEAM_ADDITION_PEOPLE} pessoas por vez.`;
export const NO_PROJECT = "Marque ao menos uma obra.";
export const PROJECTS_OPTIONAL = "opcional para convite";
export const PARTIAL_EMAIL =
	"Termine o e-mail para convidar, como nome@empresa.com.br.";
export const ALREADY_MEMBER = "Já é da construtora.\nBusque pelo nome.";
export const PROJECTS_LOADING = "Carregando obras";
export const PROJECTS_FAILED =
	"Não foi possível carregar as obras.\nConfira sua conexão e tente de novo.";
export const ADDING = "Adicionando…";
export const RETRY = "Tentar de novo";
export const ADD_FAILED = "Não foi possível adicionar";
export const ADD_FAILED_DETAIL = "Confira sua conexão e tente de novo.";

const INVITE_HELP =
	"Quem é de fora recebe um convite por e-mail, que vale 7 dias.";

export const PEOPLE_HELP = {
	admin: `Quem já está na construtora aparece pelo nome e entra direto.\n${INVITE_HELP}`,
	manager: `Quem já está na construtora aparece pelo nome e entra direto, como assistente.\n${INVITE_HELP}`,
};
export const PROJECTS_HELP = {
	admin:
		"Cada pessoa entra em todas as obras marcadas.\nSem obra, quem é convidado entra só na construtora.",
	manager: "Aparecem as obras em que você é gerente.",
};

export const REFUSAL_TEXT: Record<TeamAdditionRefusal, string> = {
	"project-delivered":
		"Uma das obras já foi entregue.\nAtualize a lista de obras.",
	"project-gone": "Uma das obras não existe mais.\nAtualize a lista de obras.",
	"person-gone": "Uma das pessoas não está mais na construtora.",
	"person-admin": "Uma das pessoas agora é admin e já está em todas as obras.",
	forbidden: "Você não pode mais adicionar pessoas a estas obras.",
};

export const submitText = (count: number) =>
	count === 0 ? ADD_PEOPLE : `Adicionar ${peopleCountText(count)}`;

const plural = (count: number, one: string, many: string) =>
	`${count} ${count === 1 ? one : many}`;

export function sentText({
	added,
	sent = 0,
	notSent = 0,
}: {
	added: number;
	sent?: number;
	notSent?: number;
}) {
	const done = [
		added > 0 && plural(added, "pessoa adicionada", "pessoas adicionadas"),
		sent > 0 && plural(sent, "convite enviado", "convites enviados"),
	].filter(Boolean);
	const failed =
		notSent > 0 &&
		`${plural(notSent, "convite não enviado", "convites não enviados")}.\n${
			notSent === 1
				? "Reenvie pelo menu do convite."
				: "Reenvie pelo menu dos convites."
		}`;
	return [done.join(" e "), failed].filter(Boolean).join(".\n");
}

export const inviteOptionText = (email: string) => `Convidar ${email}`;

export const roleOfLabel = (name: string) => `Papel de ${name}`;
export const removeLabel = (name: string) => `Tirar ${name}`;
