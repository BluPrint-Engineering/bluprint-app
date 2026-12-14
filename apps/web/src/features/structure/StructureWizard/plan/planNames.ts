export const floorName = (floor: number) => `${floor}º andar`;

export const basementName = (depth: number, basements: number) =>
	basements === 1 && depth === 1 ? "Subsolo" : `Subsolo ${depth}`;

export const GROUND_FLOOR = "Térreo";
export const GROUND_HALL = "Hall de entrada";
