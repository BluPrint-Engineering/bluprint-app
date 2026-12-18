import {
	DISCIPLINE_NOT_APPLIED,
	DISCIPLINE_WITHOUT_PLAN,
	PLAN_LOCATION_INVALID,
	PROJECT_DELIVERED,
} from "@bluprint/shared";
import { ApiError } from "@/lib/api";
import { PlanImageTooLarge } from "./fitPlanImage";

export type PlanSaveFailure = { message: string; retry: boolean };

const REFUSED: Record<string, string> = {
	[PROJECT_DELIVERED]: "A obra foi entregue e não recebe plantas.",
	[DISCIPLINE_NOT_APPLIED]:
		"Esta disciplina não vale em todos os locais escolhidos.",
	[DISCIPLINE_WITHOUT_PLAN]: "Esta disciplina não tem planta própria.",
	[PLAN_LOCATION_INVALID]: "Um local escolhido não recebe planta.",
};

const RETRY =
	"Não foi possível salvar a planta.\nConfira sua conexão e tente de novo.";
const TOO_LARGE = "Imagem muito grande.\nRecorte a planta.";

export function planSaveFailure(error: unknown): PlanSaveFailure {
	if (error instanceof PlanImageTooLarge) {
		return { message: TOO_LARGE, retry: false };
	}
	if (typeof navigator !== "undefined" && navigator.onLine === false) {
		return { message: "Sem conexão.\nA planta não foi salva.", retry: true };
	}
	const code = error instanceof ApiError ? error.problem?.code : undefined;
	const refused = code ? REFUSED[code] : undefined;
	if (refused) return { message: refused, retry: false };
	return { message: RETRY, retry: true };
}
