export const REVISION_ITEM = "Revisão anterior";
export const REVISION_TITLE = "Revisão anterior";
export const REVISION_EMPTY = "Nenhum pin pendente ficou na revisão anterior.";
export const REVISION_LOAD_FAILED =
	"Não foi possível carregar os pins da revisão anterior.";
export const MOVE_CANCEL = "Cancelar";
export const MOVE_UNDO = "Desfazer";

export function pendingText(count: number) {
	return count === 1 ? "1 pendente" : `${count} pendentes`;
}

export const REVISION_FOOTER = "Mover leva o pin para a planta atual.";

export function revisionRowText(count: number) {
	return `${pendingText(count)} na revisão anterior`;
}

export function savedOn(isoDate: string) {
	return `Guardada em ${new Date(isoDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })}`;
}

export function moveItem(planName: string) {
	return `Mover para ${planName}`;
}

export function movingTitle(pinNumber: number) {
	return `Mover pin ${pinNumber}`;
}

export function moveHint(pinNumber: number) {
	return `Clique no novo lugar do pin ${pinNumber}`;
}

export function moveHintTouch(pinNumber: number) {
	return `Toque no novo lugar do pin ${pinNumber}`;
}

export function movedText(pinNumber: number, planName: string) {
	return `Pin ${pinNumber} movido para ${planName}.`;
}

export function undoneText(pinNumber: number) {
	return `Pin ${pinNumber} voltou para onde estava.`;
}

export const MOVE_FAILED =
	"Não foi possível mover o pin. Confira sua conexão e tente de novo.";
export const MOVE_DELIVERED =
	"A obra foi entregue: os pins não podem mais ser alterados.";
export const MOVE_GONE = "Este pin ou esta planta não está mais no local.";
export const MOVE_INVALID = "Este pin não pode ir para essa planta.";
export const UNDO_FAILED =
	"Não foi possível desfazer. Mova o pin de novo, se precisar.";
