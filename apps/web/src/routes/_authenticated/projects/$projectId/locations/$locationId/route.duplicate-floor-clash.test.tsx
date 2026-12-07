import { LOCATION_NAME_TAKEN } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	build,
	nameField,
	obra,
	openDuplicate,
	pathOf,
	submit,
	typeName,
} from "@/test/locationDuplicate";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";

describe("duplicating a floor whose units clash", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("numbers the units of a floor without a number as copies past the first", async () => {
		const terreo = floor("Térreo", ["Loja 1", "Loja 2"]);
		const first = floor("Térreo 2", ["Loja 1 cópia 1", "Loja 2 cópia 1"]);
		const api = writableApi(
			obra(),
			structureOf([tower("Torre A", [terreo, first])]),
			{ remaining: 12 },
		);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(terreo.id));
		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");
		await typeName(dialog, "Térreo 3");

		await submit(dialog);

		expect(
			await screen.findByText("Andar Térreo 3 criado."),
		).toBeInTheDocument();
		expect(
			api.created[0]?.locations
				.filter(({ type }) => type === "unit")
				.map(({ name }) => name),
		).toEqual(["Loja 1 cópia 2", "Loja 2 cópia 2"]);
	});

	test("numbers the copy past the units someone else just created", async () => {
		const terreo = floor("Térreo", ["Loja 1", "Loja 2"]);
		const towerA = tower("Torre A", [terreo]);
		const api = writableApi(obra(), structureOf([towerA]), {
			remaining: 12,
			create: (_body, attempt) => {
				if (attempt !== 1) return undefined;
				towerA.floors.push(
					floor("Mezanino", ["Loja 1 cópia 1", "Loja 2 cópia 1"]),
				);
				return problem(409, LOCATION_NAME_TAKEN, {
					names: ["Loja 1 cópia 1", "Loja 2 cópia 1"],
				});
			},
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(terreo.id));
		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");
		await typeName(dialog, "Térreo 2");

		await submit(dialog);

		expect(
			await within(dialog).findByText(
				"As unidades “Loja 1 cópia 1” e “Loja 2 cópia 1” acabaram de ser criadas nesta torre. Tente de novo para usar o próximo número de cópia.",
			),
		).toBeInTheDocument();
		await submit(dialog);

		expect(
			await screen.findByText("Andar Térreo 2 criado."),
		).toBeInTheDocument();
		expect(
			api.created[1]?.locations
				.filter(({ type }) => type === "unit")
				.map(({ name }) => name),
		).toEqual(["Loja 1 cópia 2", "Loja 2 cópia 2"]);
	});

	test("asks for another floor number when a renumbered unit is taken", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			create: () =>
				problem(409, LOCATION_NAME_TAKEN, { names: ["1101", "1102"] }),
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");

		await submit(dialog);

		expect(
			await within(dialog).findByText(
				"Já existem as unidades “1101” e “1102” na Torre A. Troque o número do andar e tente de novo.",
			),
		).toBeInTheDocument();
		expect(
			within(dialog).queryByText(/Confira sua conexão/),
		).not.toBeInTheDocument();
		expect(nameField(dialog)).toHaveAttribute("aria-invalid", "false");
	});
});
