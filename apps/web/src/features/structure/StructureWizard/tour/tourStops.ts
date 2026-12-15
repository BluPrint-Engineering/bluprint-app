import type { TutorialChapter } from "@bluprint/shared";

export type TourLayout = "mobile" | "desktop";

export interface TourStop {
	target: string;
	text: string;
	placement: "top" | "bottom" | "left";
	spotlightRadius?: number;
}

export interface TourWhere {
	extending: boolean;
	towers: number;
}

interface StopSpec extends Omit<TourStop, "text"> {
	text: string | ((where: TourWhere) => string);
	onlyCreating?: true;
}

type Chapters = Record<
	TutorialChapter,
	Record<TourLayout, readonly StopSpec[]>
>;

const range: StopSpec = {
	target: "range",
	text: "Cada faixa cria vários andares de uma vez, com os mesmos finais.",
	placement: "top",
};
const finals: StopSpec = {
	target: "finals",
	text: "Cada final vira uma unidade por andar: 01 e 02 no 2º andar são 201 e 202.",
	placement: "top",
};
const help: StopSpec = {
	target: "help",
	text: "Dúvida num passo? O ícone ao lado do título explica mais.",
	placement: "bottom",
	spotlightRadius: 22,
};
const preview: StopSpec = {
	target: "preview",
	text: "A prévia mostra o resultado enquanto você preenche.",
	placement: "left",
};

const areaGroups: StopSpec = {
	target: "area-groups",
	text: ({ extending, towers }) => {
		if (extending) {
			return towers > 1
				? "Cada área comum fica nas torres escolhidas ou num andar só."
				: "Cada área comum fica num andar só.";
		}
		return towers > 1
			? "Cada área comum fica na obra, nas torres escolhidas ou num andar só."
			: "Cada área comum fica na obra ou num andar só.";
	},
	placement: "bottom",
};
const catalog: StopSpec = {
	target: "catalog",
	text: "Tipologia é a lista de cômodos de um tipo de unidade.",
	placement: "bottom",
};
const rules: StopSpec = {
	target: "rules",
	text: "As regras dizem qual tipologia cada unidade recebe, por final e andar.",
	placement: "top",
};
const adjustments: StopSpec = {
	target: "adjustments",
	text: "Um local com outras disciplinas, como a garagem, se ajusta aqui.",
	placement: "top",
};
const facade: StopSpec = {
	target: "facade",
	text: "Toque num local da prévia para conferir o que ele vai receber.",
	placement: "bottom",
};
const createText = "O rascunho fica guardado até você criar a estrutura.";
const createBar: StopSpec = {
	target: "create",
	text: createText,
	placement: "top",
	onlyCreating: true,
};
const createPanel: StopSpec = {
	target: "create",
	text: createText,
	placement: "left",
	onlyCreating: true,
};

const CHAPTERS: Chapters = {
	"structure.towers": {
		mobile: [range, finals, help],
		desktop: [range, finals, help, preview],
	},
	"structure.areas": { mobile: [areaGroups], desktop: [areaGroups] },
	"structure.types": { mobile: [catalog, rules], desktop: [catalog, rules] },
	"structure.disciplines": {
		mobile: [adjustments],
		desktop: [adjustments, createPanel],
	},
	"structure.preview": { mobile: [facade, createBar], desktop: [] },
};

export function stopsFor(
	chapter: TutorialChapter,
	layout: TourLayout,
	where: TourWhere,
): readonly TourStop[] {
	return CHAPTERS[chapter][layout]
		.filter((stop) => !(where.extending && stop.onlyCreating))
		.map(({ onlyCreating: _, text, ...stop }) => ({
			...stop,
			text: typeof text === "string" ? text : text(where),
		}));
}

export const tourSelector = (stop: TourStop) => `[data-tour="${stop.target}"]`;

export type TourSection =
	| "towers"
	| "areas"
	| "types"
	| "disciplines"
	| "preview";

export function chapterOfSection(
	section: TourSection,
): `structure.${TourSection}` {
	return `structure.${section}`;
}

export interface TourEvent {
	kind: "next" | "prev" | "skip" | "close" | "missing";
	index: number;
}
