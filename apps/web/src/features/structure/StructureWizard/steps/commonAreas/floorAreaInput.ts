export type FloorAreaInput = {
	name: string;
	tower: number;
	floor: string;
	typology: string | null;
};

export const EMPTY_FLOOR_AREA: FloorAreaInput = {
	name: "",
	tower: 0,
	floor: "",
	typology: null,
};
