import { screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
	idOf,
	openWizard,
	resetStorageAndGlobals,
	seedTower,
	unitAt,
} from "@/test/wizardAdjustments";

afterEach(resetStorageAndGlobals);

test("a stored adjustment of marked locations is labelled with their names up to three", async () => {
	seedTower((draft) => {
		draft.projectAreas = [
			{ key: "garage", name: "Garagem", typology: null },
			{ key: "party", name: "Salão de festas", typology: null },
		];
		draft.adjustments = [
			{
				key: "adjustment-1",
				target: { kind: "marked" },
				addresses: ["project:area:garage", "project:area:party"],
				on: [],
				off: [idOf("Pintura")],
			},
		];
	});
	openWizard();
	expect(
		await screen.findByText("Garagem e Salão de festas · 2 locais"),
	).toBeInTheDocument();
});

test("a stored adjustment of five marked locations is labelled by the count", async () => {
	seedTower((draft) => {
		draft.adjustments = [
			{
				key: "adjustment-1",
				target: { kind: "marked" },
				addresses: [
					unitAt(draft, 1, 1),
					unitAt(draft, 1, 2),
					unitAt(draft, 2, 1),
					unitAt(draft, 2, 2),
					`tower:${draft.towers[0]?.key}:floor:2:hall`,
				],
				on: [],
				off: [idOf("Pintura")],
			},
		];
	});
	openWizard();
	expect(await screen.findByText("5 locais marcados")).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Tirar o ajuste de 5 locais marcados" }),
	).toBeInTheDocument();
});

test("a stored adjustment on a ground floor and one on a tower of several are labelled by place", async () => {
	seedTower((draft) => {
		const first = draft.towers[0];
		if (!first) throw new Error("missing tower");
		draft.towers = [
			first,
			{
				...first,
				key: "tower-90",
				name: "Torre B",
				ranges: [
					{
						key: "range-90",
						first: "1",
						last: "1",
						finals: "01",
						noUnits: false,
					},
				],
			},
		];
		draft.adjustments = [
			{
				key: "adjustment-1",
				target: { kind: "floor", floor: `tower:${first.key}:ground` },
				addresses: [`tower:${first.key}:ground:hall`],
				on: [],
				off: [idOf("Hidráulica")],
			},
			{
				key: "adjustment-2",
				target: { kind: "tower", tower: "tower:tower-90" },
				addresses: ["tower:tower-90:floor:1:unit:1"],
				on: [idOf("Pintura")],
				off: [],
			},
		];
	});
	openWizard();
	expect(
		await screen.findByText("Térreo, Torre A · 1 local"),
	).toBeInTheDocument();
	expect(screen.getByText("Torre B · 1 local")).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Tirar o ajuste de Torre B" }),
	).toBeInTheDocument();
});
