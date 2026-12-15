import { describe, expect, it } from "vitest";
import { stopsFor, type TourLayout, type TourWhere } from "./tourStops";

// BLA-206 plan, "Paradas e frases": chapters 2 to 5 of the Montar estrutura tutorial.
const creating = (towers: number): TourWhere => ({ extending: false, towers });
const extending = (towers: number): TourWhere => ({ extending: true, towers });

function summary(
	chapter: Parameters<typeof stopsFor>[0],
	layout: TourLayout,
	where: TourWhere,
) {
	return stopsFor(chapter, layout, where).map(({ target, text }) => [
		target,
		text,
	]);
}

describe("chapter 2, Áreas comuns", () => {
	it.each(["mobile", "desktop"] as const)(
		"has one stop on the three groups on a %s, naming the obra only with several towers",
		(layout) => {
			expect(summary("structure.areas", layout, creating(2))).toEqual([
				[
					"area-groups",
					"Cada área comum fica na obra, nas torres escolhidas ou num andar só.",
				],
			]);
			expect(summary("structure.areas", layout, creating(1))).toEqual([
				["area-groups", "Cada área comum fica na obra ou num andar só."],
			]);
		},
	);

	it("when adding floors drops the groups that mode does not show", () => {
		expect(summary("structure.areas", "mobile", extending(2))[0]?.[1]).toBe(
			"Cada área comum fica nas torres escolhidas ou num andar só.",
		);
		expect(summary("structure.areas", "mobile", extending(1))[0]?.[1]).toBe(
			"Cada área comum fica num andar só.",
		);
	});
});

describe("chapter 3, Tipologias", () => {
	it.each(["mobile", "desktop"] as const)(
		"points at the unit catalog, then at the rules, on a %s",
		(layout) => {
			expect(summary("structure.types", layout, creating(1))).toEqual([
				["catalog", "Tipologia é a lista de cômodos de um tipo de unidade."],
				[
					"rules",
					"As regras dizem qual tipologia cada unidade recebe, por final e andar.",
				],
			]);
			expect(stopsFor("structure.types", layout, extending(1))).toEqual(
				stopsFor("structure.types", layout, creating(1)),
			);
		},
	);
});

describe("chapter 4, Disciplinas", () => {
	it("on a phone has only Ajustes por local: the create button is in step 5", () => {
		expect(summary("structure.disciplines", "mobile", creating(1))).toEqual([
			[
				"adjustments",
				"Um local com outras disciplinas, como a garagem, se ajusta aqui.",
			],
		]);
	});

	it("on a desktop ends on the create button, which sits in the preview panel", () => {
		const stops = stopsFor("structure.disciplines", "desktop", creating(1));

		expect(stops.map((stop) => stop.target)).toEqual(["adjustments", "create"]);
		expect(stops[1]).toMatchObject({
			text: "O rascunho fica guardado até você criar a estrutura.",
			placement: "left",
		});
	});

	it("when adding floors has no create button stop", () => {
		expect(
			stopsFor("structure.disciplines", "desktop", extending(1)).map(
				(stop) => stop.target,
			),
		).toEqual(["adjustments"]);
	});
});

describe("chapter 5, Prévia", () => {
	it("on a phone points at the facade, then at the create button of the bottom bar", () => {
		const stops = stopsFor("structure.preview", "mobile", creating(1));

		expect(stops.map((stop) => stop.target)).toEqual(["facade", "create"]);
		expect(stops[0]?.text).toBe(
			"Toque num local da prévia para conferir o que ele vai receber.",
		);
		expect(stops[1]).toMatchObject({
			text: "O rascunho fica guardado até você criar a estrutura.",
			placement: "top",
		});
	});

	it("on a phone when adding floors keeps only the facade", () => {
		expect(
			stopsFor("structure.preview", "mobile", extending(1)).map(
				(stop) => stop.target,
			),
		).toEqual(["facade"]);
	});

	it("does not exist on a desktop, where the preview sits beside the steps", () => {
		expect(stopsFor("structure.preview", "desktop", creating(1))).toEqual([]);
	});
});

describe("the whole tutorial", () => {
	it("has nine stops on both layouts when creating: the desktop trades the facade for the preview panel", () => {
		const count = (layout: TourLayout) =>
			(
				[
					"structure.towers",
					"structure.areas",
					"structure.types",
					"structure.disciplines",
					"structure.preview",
				] as const
			).reduce(
				(sum, chapter) => sum + stopsFor(chapter, layout, creating(2)).length,
				0,
			);

		expect(count("mobile")).toBe(9);
		expect(count("desktop")).toBe(9);
	});
});
