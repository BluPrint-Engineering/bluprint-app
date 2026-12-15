import type { TutorialChapter } from "@bluprint/shared";

export type TourLayout = "mobile" | "desktop";

export interface TourStop {
	target: string;
	text: string;
	placement: "top" | "bottom" | "left";
	spotlightRadius?: number;
	onlyCreating?: true;
}

type Chapters = Record<
	TutorialChapter,
	Record<TourLayout, readonly TourStop[]>
>;

const range: TourStop = {
	target: "range",
	text: "Cada faixa cria vários andares de uma vez, com os mesmos finais.",
	placement: "top",
};
const finals: TourStop = {
	target: "finals",
	text: "Cada final vira uma unidade por andar: 01 e 02 no 2º andar são 201 e 202.",
	placement: "top",
};
const help: TourStop = {
	target: "help",
	text: "Dúvida num passo? O ícone ao lado do título explica mais.",
	placement: "bottom",
	spotlightRadius: 22,
};
const preview: TourStop = {
	target: "preview",
	text: "A prévia mostra o resultado enquanto você preenche.",
	placement: "left",
};

const CHAPTERS: Chapters = {
	"structure.towers": {
		mobile: [range, finals, help],
		desktop: [range, finals, help, preview],
	},
	"structure.areas": { mobile: [], desktop: [] },
	"structure.types": { mobile: [], desktop: [] },
	"structure.disciplines": { mobile: [], desktop: [] },
	"structure.preview": { mobile: [], desktop: [] },
};

export function stopsFor(
	chapter: TutorialChapter,
	layout: TourLayout,
	extending: boolean,
): readonly TourStop[] {
	return CHAPTERS[chapter][layout].filter(
		(stop) => !(extending && stop.onlyCreating),
	);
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
