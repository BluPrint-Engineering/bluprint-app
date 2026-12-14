export const towerAddress = (tower: string) => `tower:${tower}`;

export const groundAddress = (tower: string) => `${towerAddress(tower)}:ground`;

export const basementAddress = (tower: string, depth: number) =>
	`${towerAddress(tower)}:basement:${depth}`;

export const entranceHallAddress = (tower: string) =>
	`${groundAddress(tower)}:hall`;

export const floorAddress = (tower: string, floor: number) =>
	`${towerAddress(tower)}:floor:${floor}`;

export const unitAddress = (tower: string, floor: number, final: number) =>
	`${floorAddress(tower, floor)}:unit:${final}`;

export const floorHallAddress = (tower: string, floor: number) =>
	`${floorAddress(tower, floor)}:hall`;

export const floorAreaAddress = (tower: string, floor: number, area: string) =>
	`${floorAddress(tower, floor)}:area:${area}`;

export const groundAreaAddress = (tower: string, area: string) =>
	`${groundAddress(tower)}:area:${area}`;

export const basementAreaAddress = (
	tower: string,
	depth: number,
	area: string,
) => `${basementAddress(tower, depth)}:area:${area}`;

export const towerAreaAddress = (tower: string, area: string) =>
	`${towerAddress(tower)}:area:${area}`;

export const projectAreaAddress = (area: string) => `project:area:${area}`;
