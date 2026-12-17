import {
	type Contractor,
	type LocationDiscipline,
	PIN_TITLE_MAX_LENGTH,
	type Plan,
	type Room,
} from "@bluprint/shared";
import { z } from "zod";
import type { PinSubmission } from "../api/createPin";
import type { PinPhoto } from "../PhotoField/PhotoField";

export interface PinDraft {
	id: string;
	x: number;
	y: number;
}

export interface NewPinSetup {
	plan: Plan;
	onGeneral: boolean;
	disciplines: readonly LocationDiscipline[];
	rooms: readonly Room[];
	contractors: readonly Contractor[];
	colorOf: (disciplineId: string) => string;
}

export interface NewPinValues {
	photos: PinPhoto[];
	title: string;
	description: string;
	roomId: string;
	disciplineId: string;
	contractorId: string;
}

export type UploadIds = Pick<
	PinSubmission["photos"][number],
	"fileId" | "thumbnailId"
>;

export function contractorsServing(
	contractors: readonly Contractor[],
	disciplineId: string,
): Contractor[] {
	return contractors.filter(
		({ active, disciplineIds }) =>
			active && disciplineIds.includes(disciplineId),
	);
}

export function soleContractorId(
	contractors: readonly Contractor[],
	disciplineId: string,
): string {
	const serving = contractorsServing(contractors, disciplineId);
	return serving.length === 1 ? (serving[0]?.id ?? "") : "";
}

export function blankPin(setup: NewPinSetup): NewPinValues {
	const disciplineId = setup.onGeneral ? "" : setup.plan.disciplineId;
	return {
		photos: [],
		title: "",
		description: "",
		roomId: "",
		disciplineId,
		contractorId: disciplineId
			? soleContractorId(setup.contractors, disciplineId)
			: "",
	};
}

export function newPinSchema(setup: Pick<NewPinSetup, "rooms">) {
	return z.object({
		photos: z.array(z.custom<PinPhoto>()).min(1, "Adicione uma foto ao pin."),
		title: z
			.string()
			.trim()
			.min(1, "Dê um título ao pin.")
			.max(PIN_TITLE_MAX_LENGTH),
		description: z.string(),
		roomId:
			setup.rooms.length > 0
				? z.string().min(1, "Escolha o cômodo.")
				: z.string(),
		disciplineId: z.string().min(1, "Escolha a disciplina."),
		contractorId: z.string(),
	}) satisfies z.ZodType<NewPinValues>;
}

export function toSubmission({
	values,
	draft,
	setup,
	uploadIdsOf,
}: {
	values: NewPinValues;
	draft: PinDraft;
	setup: NewPinSetup;
	uploadIdsOf: (photoId: string) => UploadIds;
}): PinSubmission {
	return {
		id: draft.id,
		planId: setup.plan.id,
		...(setup.onGeneral && { disciplineId: values.disciplineId }),
		roomId: values.roomId || null,
		contractorId: values.contractorId || null,
		title: values.title,
		description: values.description.trim() || null,
		x: draft.x,
		y: draft.y,
		photos: values.photos.map((photo) => ({
			...photo,
			...uploadIdsOf(photo.id),
		})),
	};
}
