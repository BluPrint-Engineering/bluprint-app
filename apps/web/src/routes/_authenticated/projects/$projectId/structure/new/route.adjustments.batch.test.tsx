import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { createButton, user } from "@/test/structureWizard";
import {
	applyOnFloor,
	batchGone,
	describeTwoFloors,
	inBatch,
	openBatch,
	openWizard,
	resetStorageAndGlobals,
} from "@/test/wizardAdjustments";

afterEach(resetStorageAndGlobals);

test("the button counts the locations it will reach", async () => {
	openWizard();
	await describeTwoFloors();
	await openBatch();
	await user.selectOptions(
		inBatch().getByRole("combobox", { name: "Andar" }),
		"1º andar",
	);
	expect(inBatch().getByRole("button", { name: /^Aplicar/ })).toHaveTextContent(
		"Aplicar a 3 locais",
	);
	await user.selectOptions(
		inBatch().getByRole("combobox", { name: "Andar" }),
		"Térreo",
	);
	expect(inBatch().getByRole("button", { name: /^Aplicar/ })).toHaveTextContent(
		"Aplicar a 1 local",
	);
});

test("a new discipline made inside the batch comes back checked with the other boxes as they were", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await openBatch();
	await user.click(inBatch().getByRole("checkbox", { name: "Hidráulica" }));
	await user.click(inBatch().getByRole("button", { name: "Nova disciplina" }));
	await user.type(screen.getByRole("textbox", { name: "Nome" }), "Gesso");
	await user.click(screen.getByRole("radio", { name: /Só onde for ligada/ }));
	await user.click(screen.getByRole("button", { name: "Criar" }));
	await waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Nova disciplina" }),
		).not.toBeInTheDocument(),
	);
	expect(inBatch().getByRole("checkbox", { name: "Gesso" })).toBeChecked();
	expect(
		inBatch().getByRole("checkbox", { name: "Hidráulica" }),
	).not.toBeChecked();
	expect(inBatch().getByRole("checkbox", { name: "Elétrica" })).toBeChecked();
	await user.click(inBatch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
	expect(
		screen.getByText("Liga Gesso. Desliga Hidráulica."),
	).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(api.sent[0]?.disciplines).toEqual([
		{ id: expect.any(String), name: "Gesso", appliesEverywhere: false },
	]);
});

test("applying sends nothing, and the adjustment survives a reload while the batch stays closed", async () => {
	const api = openWizard();
	await describeTwoFloors();
	const before = [...api.requests];
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	expect(api.requests).toEqual(before);
	expect(api.requests.filter((request) => request.startsWith("POST"))).toEqual(
		[],
	);
	cleanup();
	openWizard();
	expect(
		await screen.findByText("2º andar, Torre A · 3 locais"),
	).toBeInTheDocument();
	expect(screen.getByText("Desliga Hidráulica e Pintura.")).toBeInTheDocument();
	expect(
		screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
	).not.toBeInTheDocument();
});

test("closing the batch returns focus to Ajustar disciplinas, and closing Nova disciplina returns it to the button inside the batch", async () => {
	openWizard();
	await describeTwoFloors();
	await openBatch();
	await user.click(inBatch().getByRole("button", { name: "Nova disciplina" }));
	await user.click(screen.getByRole("button", { name: "Cancelar" }));
	await waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Nova disciplina" }),
		).not.toBeInTheDocument(),
	);
	await waitFor(() =>
		expect(
			inBatch().getByRole("button", { name: "Nova disciplina" }),
		).toHaveFocus(),
	);
	await user.click(inBatch().getByRole("button", { name: "Cancelar" }));
	await batchGone();
	await waitFor(() =>
		expect(
			screen.getByRole("button", { name: "Ajustar disciplinas" }),
		).toHaveFocus(),
	);
});
