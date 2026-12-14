import type { AreaFloor } from "../../draft/wizardDraftFormat";

export type FloorAreaInput = {
	name: string;
	tower: string;
	floor: AreaFloor | null;
	typology: string | null;
};

export const EMPTY_FLOOR_AREA: FloorAreaInput = {
	name: "",
	tower: "",
	floor: null,
	typology: null,
};
