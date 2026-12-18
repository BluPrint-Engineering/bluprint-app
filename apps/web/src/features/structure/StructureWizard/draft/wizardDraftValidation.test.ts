import { draftOf } from "./wizardDraftFixtures";
import type {
	AreaFloor,
	FloorAreaDraft,
	WizardDraft,
} from "./wizardDraftFormat";
import { firstInvalidField, validateDraft } from "./wizardDraftValidation";

function numbered(number: number): AreaFloor {
	return { kind: "numbered", number };
}

function floorArea(
	floor: number | "ground",
	area: Partial<FloorAreaDraft> = {},
): FloorAreaDraft {
	return {
		key: `area-${floor}`,
		tower: "tower-0",
		floor: floor === "ground" ? { kind: "ground" } : numbered(floor),
		name: "Terraço",
		typology: null,
		...area,
	};
}

function withFloorAreas(
	draft: WizardDraft,
	...floorAreas: FloorAreaDraft[]
): WizardDraft {
	return { ...draft, floorAreas };
}

describe("validateDraft", () => {
	test("accepts a complete draft", () => {
		expect(validateDraft(draftOf({}, {}))).toEqual({});
	});

	test("asks for each empty field in portuguese", () => {
		expect(validateDraft(draftOf({ first: "", last: "", finals: "" }))).toEqual(
			{
				"range-0-0-first": "Informe o primeiro andar.",
				"range-0-0-last": "Informe o último andar.",
				"range-0-0-finals": "Informe os finais desta faixa.",
			},
		);
	});

	test.each([["2abc"], ["2.5"], ["0"], ["-1"]])(
		"refuses %s as a first floor",
		(first) => {
			expect(validateDraft(draftOf({ first }))).toEqual({
				"range-0-0-first": "Use um andar a partir do 1º.",
			});
		},
	);

	test("compares the last floor with the first and refuses one that is not a whole number", () => {
		expect(validateDraft(draftOf({ first: "5", last: "4" }))).toEqual({
			"range-0-0-last":
				"O último andar precisa ser igual ou maior que o primeiro.",
		});
		expect(validateDraft(draftOf({ last: "2.5" }))).toEqual({
			"range-0-0-last":
				"O último andar precisa ser igual ou maior que o primeiro.",
		});
		expect(validateDraft(draftOf({ first: "", last: "4" }))).toEqual({
			"range-0-0-first": "Informe o primeiro andar.",
		});
	});

	test.each([
		["digits", "01, x", "Use números de 1 a 30, como 01, 02."],
		["digits", "001", "Use números de 1 a 30, como 01, 02."],
		["digits", "00", "Use números de 1 a 30, como 01, 02."],
		["digits", "A, B", "Use números de 1 a 30, como 01, 02."],
		["letters", "01, 02", "Use letras de A a Z, como A, B."],
		["letters", "AB", "Use letras de A a Z, como A, B."],
		["digits", "01, 31", "De 1 a 30 unidades por andar."],
	] as const)("refuses %s finals %s", (numbering, finals, message) => {
		expect(validateDraft({ ...draftOf({ finals }), numbering })).toEqual({
			"range-0-0-finals": message,
		});
	});

	test("accepts finals separated by commas or spaces, in either case", () => {
		expect(validateDraft(draftOf({ finals: "1 3" }))).toEqual({});
		expect(
			validateDraft({ ...draftOf({ finals: "a,  c" }), numbering: "letters" }),
		).toEqual({});
	});

	test("needs no finals in a range without units", () => {
		expect(validateDraft(draftOf({ noUnits: true, finals: "" }))).toEqual({});
	});

	test("names the earlier range when two ranges share a floor", () => {
		const draft = draftOf({
			ranges: [
				{ first: "2", last: "10" },
				{ first: "10", last: "17" },
			],
		});

		expect(validateDraft(draft)).toEqual({
			"range-0-1-overlap":
				"O 10º andar já está na faixa 1.\nCada andar fica numa faixa só.",
		});
		expect(firstInvalidField(draft, validateDraft(draft))).toEqual({
			id: "range-0-1-first",
			section: "towers",
		});
	});

	test("asks for the name only with several towers", () => {
		expect(validateDraft(draftOf({ name: "" }))).toEqual({});
		expect(validateDraft(draftOf({ name: "" }, {}))).toEqual({
			"tower-0-name": "Informe o nome da torre.",
		});
	});

	test("refuses two towers with the same name, ignoring case and spacing", () => {
		expect(
			validateDraft(draftOf({ name: "Torre A" }, { name: " torre   a " })),
		).toEqual({
			"tower-1-name": "Já existe outra torre com esse nome.",
		});
	});
});

describe("validateDraft on one-floor common areas", () => {
	test("accepts an area inside its tower's floors", () => {
		expect(validateDraft(withFloorAreas(draftOf({}), floorArea(12)))).toEqual(
			{},
		);
	});

	test("accepts an area on a floor without units", () => {
		const draft = withFloorAreas(
			draftOf({
				ranges: [{ last: "11" }, { first: "12", noUnits: true }],
			}),
			floorArea(12),
		);

		expect(validateDraft(draft)).toEqual({});
	});

	test("flags an area whose floor is now above the tower's last floor", () => {
		const draft = withFloorAreas(
			draftOf({ last: "15" }),
			floorArea(20, { key: "terrace" }),
		);

		expect(validateDraft(draft)).toEqual({
			"floor-area-terrace": "O andar precisa estar entre o 1º e o 15º.",
		});
	});

	test("flags an area whose floor is now below the tower's first floor", () => {
		const draft = withFloorAreas(
			draftOf({ first: "3" }),
			floorArea(2, { key: "terrace" }),
		);

		expect(validateDraft(draft)).toMatchObject({
			"floor-area-terrace": "O andar precisa estar entre o 3º e o 12º.",
		});
	});

	test("flags an area on a floor that falls between two ranges", () => {
		const draft = withFloorAreas(
			draftOf({
				ranges: [
					{ first: "2", last: "7" },
					{ first: "9", last: "10" },
				],
			}),
			floorArea(8, { key: "terrace" }),
		);

		expect(validateDraft(draft)).toEqual({
			"floor-area-terrace": "O 8º andar não está em nenhuma faixa da torre.",
		});
	});

	test("flags an area whose tower has no valid floors yet", () => {
		const draft = withFloorAreas(
			draftOf({ last: "" }),
			floorArea(5, { key: "terrace" }),
		);

		expect(validateDraft(draft)).toMatchObject({
			"range-0-0-last": "Informe o último andar.",
			"floor-area-terrace": "Confira os andares da torre primeiro.",
		});
	});

	test("checks each area against its own tower", () => {
		const draft = withFloorAreas(
			draftOf({}, { last: "20" }),
			floorArea(20, { key: "on-a", tower: "tower-0" }),
			floorArea(20, { key: "on-b", tower: "tower-1" }),
		);

		expect(validateDraft(draft)).toEqual({
			"floor-area-on-a": "O andar precisa estar entre o 1º e o 12º.",
		});
	});

	test("flags a second area with the same name on one floor, ignoring case and spacing", () => {
		const draft = withFloorAreas(
			draftOf({}),
			floorArea(12, { key: "first" }),
			floorArea(12, { key: "second", name: " terraço " }),
			floorArea(11, { key: "other-floor" }),
		);

		expect(validateDraft(draft)).toEqual({
			"floor-area-second": "Esse andar já tem uma área comum com esse nome.",
		});
	});

	test("accepts an area on the ground floor", () => {
		expect(
			validateDraft(withFloorAreas(draftOf({}), floorArea("ground"))),
		).toEqual({});
	});

	test("flags an area named like the entrance hall on the ground floor", () => {
		const hall = floorArea("ground", {
			key: "entrance",
			name: "Hall de entrada",
		});

		expect(validateDraft(withFloorAreas(draftOf({}), hall))).toEqual({
			"floor-area-entrance": "Esse andar já tem uma área comum com esse nome.",
		});
	});

	test("flags a ground-floor area after the tower loses its ground floor", () => {
		const draft = withFloorAreas(
			draftOf({ ground: false }),
			floorArea("ground", { key: "party" }),
		);

		expect(validateDraft(draft)).toEqual({
			"floor-area-party": "O Térreo não existe nesta torre.",
		});
	});

	test("flags an area named like the floor's hall only while the hall is on", () => {
		const hall = floorArea(5, { key: "hall", name: "hall" });

		expect(validateDraft(withFloorAreas(draftOf({}), hall))).toEqual({
			"floor-area-hall": "Esse andar já tem uma área comum com esse nome.",
		});
		expect(
			validateDraft(withFloorAreas(draftOf({ hall: false }), hall)),
		).toEqual({});
	});

	test("ignores an area kept for a tower removed from the count", () => {
		const draft = withFloorAreas(
			draftOf({}),
			floorArea(99, { tower: "tower-1" }),
		);

		expect(validateDraft(draft)).toEqual({});
	});
});

describe("firstInvalidField", () => {
	test("finds the first field in reading order", () => {
		const draft = draftOf({}, { last: "", name: "" });

		expect(firstInvalidField(draft, validateDraft(draft))).toEqual({
			id: "tower-1-name",
			section: "towers",
		});
	});

	test("points to a range field before a common area", () => {
		const draft = withFloorAreas(draftOf({ last: "" }), floorArea(5));

		expect(firstInvalidField(draft, validateDraft(draft))).toEqual({
			id: "range-0-0-last",
			section: "towers",
		});
	});

	test("points to the common area row when the towers are valid", () => {
		const draft = withFloorAreas(
			draftOf({ last: "15" }),
			floorArea(20, { key: "terrace" }),
		);

		expect(firstInvalidField(draft, validateDraft(draft))).toEqual({
			id: "floor-area-terrace",
			section: "areas",
		});
	});

	test("finds nothing in a valid draft", () => {
		const draft = draftOf({});

		expect(firstInvalidField(draft, validateDraft(draft))).toBeUndefined();
	});
});
