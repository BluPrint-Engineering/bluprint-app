import { describe, expect, test } from "vitest";
import { floor, numberedFloors, tower } from "@/test/structureApi/builders";
import { typologyOf } from "@/test/structureApi/typologies";
import { extendedDraft } from "./wizardDraftStart";

describe("extendedDraft", () => {
	test("continues from the last numbered floor, with the units and the hall of that floor", () => {
		const draft = extendedDraft(
			tower("Torre B", [
				...numberedFloors(1, 2, 3).map((each) => ({
					...each,
					commonAreas: [
						{ id: `hall-${each.name}`, name: "Hall", typology: null },
					],
				})),
				floor("Cobertura", ["301"]),
			]),
			[],
		);

		expect(draft.towers).toHaveLength(1);
		expect(draft.towers[0]).toMatchObject({
			name: "Torre B",
			ground: false,
			hall: true,
		});
		expect(draft.towers[0]?.ranges).toEqual([
			expect.objectContaining({
				first: "3",
				last: "",
				finals: "",
				noUnits: false,
			}),
		]);
		expect(draft.extend).toEqual({ towerId: draft.extend?.towerId });
		expect(draft.numbering).toBe("digits");
	});

	test("starts at the 1º on a tower without floors", () => {
		const empty = tower("Torre A");
		const draft = extendedDraft(empty, []);

		expect(draft.towers[0]).toMatchObject({ hall: true });
		expect(draft.towers[0]?.ranges[0]).toMatchObject({
			first: "1",
			finals: "",
		});
		expect(draft.extend).toEqual({ towerId: empty.id });
	});

	test("selects the typology the highest numbered floor's Hall already follows", () => {
		const hall = typologyOf("Hall padrão", ["Circulação"], {
			locationType: "common_area",
		});
		const other = typologyOf("Corredor", [], { locationType: "common_area" });
		const draft = extendedDraft(
			tower("Torre B", [
				floor("1º andar", ["101"], [{ name: "Hall", typology: "Corredor" }]),
				floor("2º andar", ["201"], [{ name: "Hall", typology: "Hall padrão" }]),
			]),
			[hall, other],
		);

		expect(draft.towers[0]?.hall).toBe(true);
		expect(draft.towers[0]?.hallTypology).toBe(hall.id);
		expect(draft.typologies).toEqual([]);
	});

	test("leaves the hall out when the last floor has none", () => {
		const draft = extendedDraft(tower("Torre A", numberedFloors(1, 2, 2)), []);

		expect(draft.towers[0]?.hall).toBe(false);
	});

	test("keeps the project's tipologias and mirrors the finals of the last floor", () => {
		const a = typologyOf("Tipologia A", ["Sala", "Quarto"]);
		const b = typologyOf("Tipologia B", ["Sala"]);
		const draft = extendedDraft(
			tower("Torre B", [
				floor("1º andar", [
					{ name: "101", typology: "Tipologia A" },
					{ name: "102", typology: "Tipologia B" },
					{ name: "103", typology: "Tipologia A" },
					{ name: "104", typology: "Tipologia B" },
				]),
			]),
			[a, b],
		);

		expect(draft.typologies).toEqual([]);
		expect(
			draft.rules.map(({ towers, finals, typology }) => [
				towers,
				finals,
				typology,
			]),
		).toEqual([
			[[draft.towers[0]?.key], [1, 3], a.id],
			[[draft.towers[0]?.key], [2, 4], b.id],
		]);
	});

	test("types every unit with the one tipologia the last floor uses", () => {
		const a = typologyOf("Tipologia A", []);
		const draft = extendedDraft(
			tower("Torre B", [
				floor("1º andar", [
					{ name: "101", typology: "Tipologia A" },
					{ name: "102", typology: "Tipologia A" },
				]),
			]),
			[a],
		);

		expect(draft.rules).toMatchObject([
			{
				towers: [draft.towers[0]?.key],
				finals: "all",
				fromFloor: null,
				toFloor: null,
				typology: a.id,
			},
		]);
	});

	test("leaves the new units without tipologia when the last floor has none", () => {
		const draft = extendedDraft(tower("Torre B", numberedFloors(1, 2, 2)), [
			typologyOf("Tipologia A", []),
		]);

		expect(draft.rules).toEqual([]);
	});

	test("falls back to the first tipologia when the tower has no floor to mirror", () => {
		const a = typologyOf("Tipologia A", []);
		const b = typologyOf("Tipologia B", []);
		const draft = extendedDraft(tower("Torre A"), [a, b]);

		expect(draft.rules).toMatchObject([
			{
				towers: [draft.towers[0]?.key],
				finals: "all",
				fromFloor: null,
				toFloor: null,
				typology: a.id,
			},
		]);
	});

	test("starts a new Tipologia A when the project has none", () => {
		const draft = extendedDraft(tower("Torre A"), []);

		expect(draft.typologies).toMatchObject([
			{ name: "Tipologia A", rooms: [], locationType: "unit" },
		]);
		expect(draft.rules).toHaveLength(1);
	});

	test("keeps the lettered numbering the tower already uses", () => {
		const draft = extendedDraft(
			tower("Torre A", [floor("1º andar", ["1A", "1B"])]),
			[],
		);

		expect(draft.numbering).toBe("letters");
		expect(draft.towers[0]?.ranges[0]?.finals).toBe("");
	});

	test("writes a single stack once", () => {
		const draft = extendedDraft(tower("Torre A", numberedFloors(1, 2, 1)), []);

		expect(draft.towers[0]?.ranges[0]).toMatchObject({
			first: "3",
			finals: "",
		});
	});
});
