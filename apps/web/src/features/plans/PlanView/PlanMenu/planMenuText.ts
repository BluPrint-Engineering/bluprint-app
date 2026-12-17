export const PLAN_DELIVERED =
	"A obra foi entregue: as plantas não podem mais ser alteradas.";
export const PLAN_GONE = "Esta planta não está mais no local.";
export const RENAME_FAILED =
	"Não foi possível salvar o nome. Confira sua conexão e tente de novo.";
export const DELETE_FAILED =
	"Não foi possível apagar a planta. Confira sua conexão e tente de novo.";
export const DELETE_FORBIDDEN = "Só o gerente apaga uma planta que tem pins.";
export const LOCKED_ITEM = "Só o gerente apaga planta com pin";

export function leavesWithPlanText(pinCount: number | undefined) {
	if (pinCount === undefined) return "Os pins da planta saem junto.";
	if (pinCount === 0) return "Não dá para desfazer.";
	return pinCount === 1
		? "1 pin sai com a planta, com as fotos e os comentários."
		: `${pinCount} pins saem com a planta, com as fotos e os comentários.`;
}
