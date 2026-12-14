import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { createButton, typeInto, user } from "@/test/structureWizard";
import {
	applyOnFloor,
	applyOnTower,
	batchGone,
	describeTwoFloors,
	disciplinesOf,
	idOf,
	inBatch,
	openBatch,
	openWizard,
	resetStorageAndGlobals,
	seedTower,
} from "@/test/wizardAdjustments";

const OFF_PLUMBING_AND_PAINTING = [
	{ disciplineId: idOf("Hidráulica"), applies: false },
	{ disciplineId: idOf("Pintura"), applies: false },
];

afterEach(resetStorageAndGlobals);

test("an adjustment on the 2nd floor reaches 201, 202 and the Hall and shows as a row", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	expect(screen.getByText("2º andar, Torre A · 3 locais")).toBeInTheDocument();
	expect(screen.getByText("Desliga Hidráulica e Pintura.")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(disciplinesOf(api.sent, "201")).toEqual(OFF_PLUMBING_AND_PAINTING);
	expect(disciplinesOf(api.sent, "202")).toEqual(OFF_PLUMBING_AND_PAINTING);
	expect(
		api.sent[0]?.locations
			.filter((location) => location.name === "Hall")
			.map((location) => location.disciplines),
	).toEqual([undefined, OFF_PLUMBING_AND_PAINTING]);
	expect(disciplinesOf(api.sent, "101")).toBeUndefined();
});

test("widening the finals gives the new units the default and keeps the row at 3 locations", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	await typeInto("Finais", "01, 04");
	await user.tab();
	expect(screen.getByText("2º andar, Torre A · 3 locais")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(disciplinesOf(api.sent, "201")).toEqual(OFF_PLUMBING_AND_PAINTING);
	expect(disciplinesOf(api.sent, "203")).toBeUndefined();
	expect(disciplinesOf(api.sent, "204")).toBeUndefined();
});

test("a discipline created for the whole works after the adjustment leaves 201 with Elétrica and Gesso", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	await openBatch();
	await user.click(inBatch().getByRole("button", { name: "Nova disciplina" }));
	await user.type(screen.getByRole("textbox", { name: "Nome" }), "Gesso");
	await user.click(
		screen.getByRole("radio", { name: /Em todas as unidades e áreas comuns/ }),
	);
	await user.click(screen.getByRole("button", { name: "Criar" }));
	await user.click(inBatch().getByRole("button", { name: "Cancelar" }));
	await batchGone();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(api.sent[0]?.disciplines).toEqual([
		{ id: expect.any(String), name: "Gesso", appliesEverywhere: true },
	]);
	expect(disciplinesOf(api.sent, "201")).toEqual(OFF_PLUMBING_AND_PAINTING);
});

test("an adjustment on the tower leaves a common area of the works alone", async () => {
	seedTower((current) => {
		current.projectAreas = [{ key: "garage", name: "Garagem", typology: null }];
	});
	const api = openWizard();
	await applyOnTower("Pintura");
	expect(screen.getByText("Torre única · 7 locais")).toBeInTheDocument();
	expect(screen.getByText("Desliga Pintura.")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	const off = [{ disciplineId: idOf("Pintura"), applies: false }];
	expect(disciplinesOf(api.sent, "201")).toEqual(off);
	expect(disciplinesOf(api.sent, "Garagem")).toBeUndefined();
});

test("taking an adjustment out undoes only what it did", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	await applyOnTower("Pintura", "Pintura");
	expect(screen.getByText("Torre única · 7 locais")).toBeInTheDocument();
	await user.click(
		screen.getByRole("button", { name: "Tirar o ajuste de 2º andar, Torre A" }),
	);
	expect(screen.queryByText("2º andar, Torre A · 3 locais")).toBeNull();
	expect(screen.getByText("Torre única · 7 locais")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	const offPainting = [{ disciplineId: idOf("Pintura"), applies: false }];
	expect(disciplinesOf(api.sent, "201")).toEqual(offPainting);
	expect(disciplinesOf(api.sent, "101")).toEqual(offPainting);
});

test("shortening the range until the 2nd floor is gone drops its adjustment on leaving the field", async () => {
	openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica");
	expect(screen.getByText("2º andar, Torre A · 3 locais")).toBeInTheDocument();
	await typeInto("Último andar", "1");
	await user.tab();
	await waitFor(() =>
		expect(screen.queryByText(/^2º andar, Torre A/)).not.toBeInTheDocument(),
	);
	expect(
		screen.getByText(
			"Nenhum ajuste. Cada local começa com suas disciplinas padrão.",
		),
	).toBeInTheDocument();
});

test("the floor selector offers the floors of the draft and nothing else", async () => {
	openWizard();
	await describeTwoFloors();
	await openBatch();
	const floors = inBatch().getByRole("combobox", { name: "Andar" });
	expect(
		within(floors)
			.getAllByRole("option")
			.map((option) => option.textContent),
	).toEqual(["Térreo", "1º andar", "2º andar"]);
	expect(
		inBatch().queryByText(/O lote muda as unidades e áreas comuns dali/),
	).not.toBeInTheDocument();
	await user.click(
		inBatch().getByRole("button", { name: "Ajuda: Disciplinas em lote" }),
	);
	expect(
		inBatch().getByText(
			"As outras disciplinas ficam como estão em cada local. O lote muda as unidades e áreas comuns dali, e não a lista do próprio andar ou torre. Geral vale em todo local e não entra na lista.",
		),
	).toBeInTheDocument();
});

test("without any floor the button is a disabled Aplicar", async () => {
	openWizard();
	await openBatch();
	expect(
		inBatch().getByText("Esta obra ainda não tem torre."),
	).toBeInTheDocument();
	expect(inBatch().getByRole("button", { name: "Aplicar" })).toBeDisabled();
});
