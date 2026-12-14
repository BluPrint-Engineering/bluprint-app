import type { LocationDetail } from "@bluprint/shared";

type Located = Pick<LocationDetail, "type" | "name">;

export function joinWithAnd(names: readonly string[]): string {
	if (names.length < 2) return names.join("");
	return `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}

function ofLocation({ type, name }: Located): string {
	if (type === "common_area") return `do ${name}`;
	if (type === "floor") return `do ${name}`;
	return `da ${name}`;
}

export const disciplinesFailedText = (location: Located) =>
	`As disciplinas ${ofLocation(location)} não mudaram. Confira a conexão e tente de novo.`;

export const NONE_TURNED_ON =
	"Nenhuma disciplina específica ligada. Pin novo aqui, nem na Geral, só depois de ligar uma.";

export const OFF_HERE = "Desligada neste local.";

export function ownListSentence(type: LocationDetail["type"]) {
	if (type === "floor") return "Esta lista vale só para o andar.";
	if (type === "tower") return "Esta lista vale só para a torre.";
	return undefined;
}

export const GENERAL_NOTE = "Geral vale em todo local e não entra na lista.";

export function ownListHelp(type: LocationDetail["type"]) {
	if (type === "floor") {
		return `As unidades e áreas comuns têm suas próprias listas. ${GENERAL_NOTE}`;
	}
	if (type === "tower") {
		return `Os andares, unidades e áreas comuns têm suas próprias listas. ${GENERAL_NOTE}`;
	}
	return GENERAL_NOTE;
}

export const BATCH_TITLE = "Disciplinas em lote";
export const BATCH_MENU_LABEL = "Disciplinas em lote";
export const BATCH_PENDING = "Aplicando…";
export const BATCH_PLACES_NOTE = "Marque os locais deste andar.";
export const BATCH_SCOPE_NOTE =
	"O lote muda as unidades e áreas comuns dali. A lista do próprio andar ou torre não muda.";
export const NO_TOWER = "Esta obra ainda não tem torre.";
export const NO_FLOORS = "Esta torre ainda não tem andares.";
export const EMPTY_FLOOR = "Este andar não tem unidade nem área comum.";
export const EMPTY_TOWER = "Esta torre não tem unidade nem área comum.";
export const BATCH_GONE_TEXT =
	"Um dos locais marcados não existe mais. Confira a lista e aplique de novo.";
export const BATCH_FAILED_TEXT = "Confira a conexão e tente de novo.";
export const BATCH_TOUCH_NOTE = "O lote muda só as disciplinas que você tocar.";
export const BATCH_HELP = `As outras disciplinas ficam como estão em cada local. O lote muda as unidades e áreas comuns dali, e não a lista do próprio andar ou torre. ${GENERAL_NOTE}`;
export const NEW_DISCIPLINE_HELP =
	"Andares e torres começam só com Hidráulica e Elétrica. Cor e planta própria se ajustam na configuração da obra, em Disciplinas.";
export const BATCH_READING = "Lendo as disciplinas dos locais…";
export const BATCH_READ_FAILED =
	"Não deu para ler as disciplinas destes locais. Confira a conexão e tente de novo.";

export const batchMixedText = (on: number, of: number) =>
	`Ligada em ${on} de ${of} locais.`;

export const batchApplyLabel = (count: number) =>
	count === 0
		? "Aplicar"
		: `Aplicar a ${count} ${count === 1 ? "local" : "locais"}`;

export const batchMarkedLabel = (count: number) => `Marcados (${count})`;

export const batchMarkedNote = (count: number) =>
	count === 1
		? "O local marcado na prévia."
		: `Os ${count} locais marcados na prévia.`;

export const batchAppliedText = (count: number) =>
	`Disciplinas aplicadas a ${count} ${count === 1 ? "local" : "locais"}.`;

export const batchCardLabel = (type: LocationDetail["type"]) =>
	type === "floor" || type === "tower"
		? "Aplicar às unidades e áreas comuns"
		: "Aplicar a outros locais";
