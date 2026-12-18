import {
	DISCIPLINE_NOT_APPLIED,
	DISCIPLINE_NOT_FOUND,
	PIN_CONTRACTOR_INVALID,
	PIN_DISCIPLINE_REQUIRED,
	PIN_NOT_FOUND,
	PIN_PLAN_SUPERSEDED,
	PIN_ROOM_INVALID,
	PIN_ROOM_REQUIRED,
	PROJECT_DELIVERED,
} from "@bluprint/shared";
import { ApiError } from "@/lib/api";
import { missingPinFiles } from "../api/createPin";
import type { NewPinValues } from "./newPinValues";

export type SaveFailure =
	| {
			kind: "field";
			field: keyof Pick<
				NewPinValues,
				"roomId" | "disciplineId" | "contractorId"
			>;
			message: string;
	  }
	| {
			kind: "alert";
			message: string;
			retry: boolean;
			stalePlan?: true;
			notice?: true;
	  };

export const DELIVERED = "A obra foi entregue e não recebe pins novos.";
export const NO_DISCIPLINE =
	"Nenhuma disciplina vale neste local, e o pin precisa de uma.";

export const OFFLINE =
	"Sem conexão.\nO pin não foi salvo, e as fotos continuam aqui.";
export const FAILED =
	"Não foi possível salvar o pin.\nConfira sua conexão e tente de novo.";

function fieldFailure(code: string, onGeneral: boolean): SaveFailure | null {
	switch (code) {
		case PIN_ROOM_REQUIRED:
		case PIN_ROOM_INVALID:
			return {
				kind: "field",
				field: "roomId",
				message: "Este cômodo não está mais no local.\nEscolha outro.",
			};
		case PIN_CONTRACTOR_INVALID:
			return {
				kind: "field",
				field: "contractorId",
				message: "Esta empresa não atende mais a disciplina.\nEscolha outra.",
			};
		case PIN_DISCIPLINE_REQUIRED:
		case DISCIPLINE_NOT_FOUND:
		case DISCIPLINE_NOT_APPLIED:
			return onGeneral
				? {
						kind: "field",
						field: "disciplineId",
						message: "Esta disciplina não vale mais no local.\nEscolha outra.",
					}
				: null;
		default:
			return null;
	}
}

export function saveFailureOf(
	error: unknown,
	{ onGeneral, online }: { onGeneral: boolean; online: boolean },
): SaveFailure {
	if (missingPinFiles(error)) {
		return {
			kind: "alert",
			message:
				"Uma foto não pôde ser recuperada.\nRemova a foto e tire de novo.",
			retry: false,
		};
	}
	const code = error instanceof ApiError ? error.problem?.code : undefined;
	if (code === PROJECT_DELIVERED) {
		return { kind: "alert", message: DELIVERED, retry: false };
	}
	if (code === PIN_NOT_FOUND) {
		return {
			kind: "alert",
			message: "Este pin foi excluído.\nCancele para voltar aos pins.",
			retry: false,
		};
	}
	if (code === PIN_PLAN_SUPERSEDED) {
		return {
			kind: "alert",
			message:
				"Uma revisão substituiu esta planta.\nCancele e marque o ponto na planta atual.",
			retry: false,
			stalePlan: true,
		};
	}
	const onField = code ? fieldFailure(code, onGeneral) : null;
	if (onField) return onField;
	return { kind: "alert", message: online ? FAILED : OFFLINE, retry: true };
}
