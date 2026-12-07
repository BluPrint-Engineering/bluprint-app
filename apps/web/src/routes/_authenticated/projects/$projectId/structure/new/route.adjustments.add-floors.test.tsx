import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { combine } from "@/test/structureApi/combine";
import { catalogApi } from "@/test/structureApi/disciplines";
import {
	addButton,
	dropRule,
	OBRA,
	open,
	pathFor,
	scenario,
	typeInto,
	user,
} from "@/test/structureWizard";
import {
	applyOnTower,
	batchGone,
	CATALOG,
	idOf,
	inBatch,
	openBatch,
	resetStorageAndGlobals,
} from "@/test/wizardAdjustments";

afterEach(resetStorageAndGlobals);

test("adding floors to a tower, an adjustment on the whole tower is labelled with its name", async () => {
	const api = scenario();
	open(
		combine(
			catalogApi(OBRA.id, api.structure, {}, { catalog: CATALOG }).handler,
			api.handler,
		),
		pathFor(api.towerB.id),
	);
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01");
	await dropRule(2);
	await applyOnTower("Pintura");
	expect(screen.getByText("Torre B · 4 locais")).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Tirar o ajuste de Torre B" }),
	).toBeInTheDocument();
	expect(screen.queryByText(/Torre única/)).not.toBeInTheDocument();
});

test("adding floors to a tower, the batch offers the new floors and the adjustment reaches the request", async () => {
	const api = scenario();
	open(
		combine(
			catalogApi(OBRA.id, api.structure, {}, { catalog: CATALOG }).handler,
			api.handler,
		),
		pathFor(api.towerB.id),
	);
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01");
	await dropRule(2);
	await openBatch();
	const floors = inBatch().getByRole("combobox", { name: "Andar" });
	expect(
		within(floors)
			.getAllByRole("option")
			.map((option) => option.textContent),
	).toEqual(["11º andar", "12º andar"]);
	await user.selectOptions(floors, "12º andar");
	await user.click(inBatch().getByRole("checkbox", { name: "Pintura" }));
	await user.click(inBatch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
	expect(screen.getByText("12º andar, Torre B · 2 locais")).toBeInTheDocument();
	await user.click(await addButton());
	await waitFor(() => expect(api.created).toHaveLength(1));
	expect(
		api.created[0]?.locations.find((location) => location.name === "1201")
			?.disciplines,
	).toEqual([{ disciplineId: idOf("Pintura"), applies: false }]);
});
