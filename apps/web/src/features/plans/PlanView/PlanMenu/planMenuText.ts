export const PLAN_DELIVERED =
	"A obra foi entregue: as plantas não podem mais ser alteradas.";
export const PLAN_GONE = "Esta planta não está mais no local.";
export const RENAME_FAILED =
	"Não foi possível salvar o nome.\nConfira sua conexão e tente de novo.";
export const DELETE_FAILED =
	"Não foi possível apagar a planta.\nConfira sua conexão e tente de novo.";
export const DELETE_FORBIDDEN = "Só o gerente apaga uma planta que tem pins.";
export const LOCKED_ITEM = "Só o gerente apaga planta com pin";

export const NO_PINS = "Ela não tem pin.";
export const PHOTOS_TOO = "As fotos e os comentários também.";
export const PINS_UNKNOWN = "Os pins da planta saem junto.";

export function pinsLeaveText(pinCount: number) {
	return pinCount === 1 ? "1 pin sai junto." : `${pinCount} pins saem junto.`;
}
