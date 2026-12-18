export const PLAN_WIDTH = 1600;
export const PLAN_HEIGHT = 1000;

const GRID_COLUMNS = 16;
const GRID_ROWS = 10;

export interface RoomRect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface PlanLayout {
	key: string;
	title: string;
	rooms: Record<string, RoomRect>;
}

type GridCell = [x: number, y: number, w: number, h: number];

function layout(
	key: string,
	title: string,
	cells: Record<string, GridCell>,
): PlanLayout {
	return {
		key,
		title,
		rooms: Object.fromEntries(
			Object.entries(cells).map(([name, [x, y, w, h]]) => [
				name,
				{
					x: x / GRID_COLUMNS,
					y: y / GRID_ROWS,
					w: w / GRID_COLUMNS,
					h: h / GRID_ROWS,
				},
			]),
		),
	};
}

export const planDisciplines = ["geral", "hidraulica", "eletrica"] as const;
export type PlanDiscipline = (typeof planDisciplines)[number];

export const layouts = {
	apto2d: layout("apto-2d", "Apartamento 2 dormitórios", {
		Sala: [1, 1, 6, 4],
		Cozinha: [7, 1, 4, 4],
		"Área de serviço": [11, 1, 4, 4],
		"Dormitório 1": [1, 5, 4, 4],
		"Dormitório 2": [5, 5, 4, 4],
		Banheiro: [9, 5, 3, 4],
		Sacada: [12, 5, 3, 4],
	}),
	apto3d: layout("apto-3d", "Apartamento 3 dormitórios", {
		Sala: [1, 1, 5, 4],
		Cozinha: [6, 1, 4, 4],
		"Área de serviço": [10, 1, 2, 4],
		"Banheiro social": [12, 1, 3, 4],
		Suíte: [1, 5, 4, 4],
		"Dormitório 1": [5, 5, 3, 4],
		"Dormitório 2": [8, 5, 3, 4],
		Sacada: [11, 5, 4, 4],
	}),
	studio: layout("studio", "Studio", {
		"Sala e quarto": [1, 1, 9, 8],
		Cozinha: [10, 1, 5, 4],
		Banheiro: [10, 5, 5, 4],
	}),
	apto1d: layout("apto-1d", "Apartamento 1 dormitório", {
		Sala: [1, 1, 6, 4],
		Cozinha: [7, 1, 4, 4],
		Sacada: [11, 1, 4, 4],
		Dormitório: [1, 5, 8, 4],
		Banheiro: [9, 5, 6, 4],
	}),
	hall: layout("hall", "Hall do andar", {
		Escada: [1, 1, 4, 8],
		Circulação: [5, 1, 6, 8],
		Elevadores: [11, 1, 4, 8],
	}),
	piscina: layout("piscina", "Piscina", {
		"Área da piscina": [1, 1, 10, 8],
		Deck: [11, 1, 4, 5],
		"Casa de máquinas": [11, 6, 4, 3],
	}),
	salao: layout("salao", "Salão de festas", {
		Salão: [1, 1, 9, 8],
		Cozinha: [10, 1, 5, 4],
		Banheiro: [10, 5, 5, 4],
	}),
	casaTerrea: layout("casa-terrea", "Casa térrea", {
		Sala: [1, 1, 5, 4],
		Cozinha: [6, 1, 4, 4],
		"Área de serviço": [10, 1, 5, 4],
		"Dormitório 1": [1, 5, 4, 4],
		"Dormitório 2": [5, 5, 4, 4],
		Banheiro: [9, 5, 3, 4],
		Quintal: [12, 5, 3, 4],
	}),
	sobrado: layout("sobrado", "Sobrado", {
		Sala: [1, 1, 5, 4],
		Cozinha: [6, 1, 4, 4],
		Lavabo: [10, 1, 2, 4],
		Garagem: [12, 1, 3, 4],
		Suíte: [1, 5, 5, 4],
		Dormitório: [6, 5, 4, 4],
		Banheiro: [10, 5, 5, 4],
	}),
} satisfies Record<string, PlanLayout>;

export type LayoutName = keyof typeof layouts;

export const planFileName = (
	layoutKey: string,
	discipline: PlanDiscipline | "impermeabilizacao",
) => `${layoutKey}-${discipline}.png`;

export function roomNames(layoutName: LayoutName): string[] {
	return Object.keys(layouts[layoutName].rooms);
}
