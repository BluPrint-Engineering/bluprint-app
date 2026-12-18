import { CONTRACTOR_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { contractorOf } from "@/test/contractorsApi";
import {
	AURORA,
	contractorsScreenApi,
	dialog,
	disciplineBox,
	ELETRICA,
	HIDRAULICA,
	holdReadsAfterAWrite,
	nameField,
	openContractors,
	rowNames,
	rowOf,
} from "@/test/contractorsScreen";
import { json, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { combine } from "@/test/structureApi/combine";

afterEach(resetStubsAndToasts);

const base = `/api/projects/${AURORA.id}/contractors`;

async function openNew() {
	await userEvent.click(screen.getByRole("button", { name: "Nova empresa" }));
	return dialog();
}

describe("the name of a contractor (E3)", () => {
	test("refuses an empty name in the field and sends nothing", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);
		await openNew();

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(dialog().getByText("Escreva o nome da empresa.")).toBeVisible();
		expect(nameField()).toHaveAttribute("aria-invalid", "true");
		expect(server.writes).toEqual([]);
	});

	test("refuses a name already in the project, ignoring accents and case, and creates nothing", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);
		await openNew();

		await userEvent.type(nameField(), "wack hidraulica");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(
			dialog().getByText("Wack Hidráulica já existe nesta obra."),
		).toBeVisible();
		expect(server.writes).toEqual([]);
	});

	test("puts the server's refusal of a taken name in the field", async () => {
		const { handler } = contractorsScreenApi({
			answer: () => problem(409, CONTRACTOR_NAME_TAKEN),
		});
		await openContractors(handler);
		await openNew();

		await userEvent.type(nameField(), "Hellers Instalações");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(
			await dialog().findByText("Esse nome já existe nesta obra."),
		).toBeVisible();
		expect(nameField()).toHaveAttribute("aria-invalid", "true");
	});
});

describe("Nova empresa (E4)", () => {
	test("creates the contractor by its name, then gives it the disciplines checked", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);
		await openNew();

		await userEvent.type(nameField(), "Hellers Instalações");
		await userEvent.click(disciplineBox("Hidráulica"));
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(server.writes.map(({ method, body }) => [method, body])).toEqual([
			["POST", { name: "Hellers Instalações" }],
			[
				"PATCH",
				{ name: "Hellers Instalações", disciplineIds: [HIDRAULICA.id] },
			],
		]);
		expect(rowNames("Ativas")).toContain("Hellers Instalações");
		expect(rowOf("Hellers Instalações").getByText("Hidráulica")).toBeVisible();
	});

	test("sends only the name of a contractor created with no discipline", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);
		await openNew();

		await userEvent.type(nameField(), "Hellers Instalações");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(server.writes.map(({ method, path }) => [method, path])).toEqual([
			["POST", base],
		]);
	});

	test("closes and says the contractor entered the project without waiting for the list to be read again", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(
			combine(holdReadsAfterAWrite(server.writes), handler),
		);
		await openNew();

		await userEvent.type(nameField(), "Hellers Instalações");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(
			await screen.findByText("Hellers Instalações entrou na obra."),
		).toBeVisible();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(rowNames("Ativas")).toEqual([
			"Hellers Instalações",
			"Luz Forte Elétrica",
			"Prime Instalações",
			"Wack Hidráulica",
		]);
	});

	test("sets the disciplines and says so only once they are saved, while the list is not read again", async () => {
		let answerPatch = () => {};
		const patchAnswered = new Promise<void>((resolve) => {
			answerPatch = resolve;
		});
		const { handler, server } = contractorsScreenApi({
			answer: ({ method, path }) =>
				method === "PATCH"
					? patchAnswered.then(() =>
							json({
								...contractorOf("Hellers Instalações", {
									disciplines: [HIDRAULICA],
								}),
								id: path.split("/").at(-1),
							}),
						)
					: undefined,
		});
		await openContractors(
			combine(holdReadsAfterAWrite(server.writes), handler),
		);
		await openNew();
		await userEvent.type(nameField(), "Hellers Instalações");
		await userEvent.click(disciplineBox("Hidráulica"));

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() =>
			expect(server.writes.map(({ method }) => method)).toEqual([
				"POST",
				"PATCH",
			]),
		);
		expect(dialog().getByRole("button", { name: "Salvando…" })).toBeDisabled();
		expect(
			screen.queryByText("Hellers Instalações entrou na obra."),
		).toBeNull();
		answerPatch();
		expect(
			await screen.findByText("Hellers Instalações entrou na obra."),
		).toBeVisible();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(rowOf("Hellers Instalações").getByText("Hidráulica")).toBeVisible();
	});

	test("sets the disciplines on the contractor already created when the second step failed, without creating it twice", async () => {
		const { handler, server } = contractorsScreenApi({
			answer: ({ method }, attempt) =>
				method === "PATCH" && attempt === 2
					? problem(500, "INTERNAL_ERROR")
					: undefined,
		});
		await openContractors(handler);
		await openNew();
		await userEvent.type(nameField(), "Hellers Instalações");
		await userEvent.click(disciplineBox("Elétrica"));
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));
		expect(
			await dialog().findByText(
				"Não foi possível salvar a empresa. Confira sua conexão e tente de novo.",
			),
		).toBeVisible();

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(server.writes.map(({ method }) => method)).toEqual([
			"POST",
			"PATCH",
			"PATCH",
		]);
		expect(
			server.contractors().filter(({ name }) => name === "Hellers Instalações"),
		).toEqual([
			expect.objectContaining({ disciplineIds: [ELETRICA.id], active: true }),
		]);
	});
});

describe("Editar empresa (E2)", () => {
	test("changes the name and the disciplines of the contractor tapped", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);
		await userEvent.click(
			screen.getByRole("button", { name: /^Luz Forte Elétrica/ }),
		);

		expect(
			screen.getByRole("heading", { name: "Editar empresa" }),
		).toBeVisible();
		expect(nameField()).toHaveValue("Luz Forte Elétrica");
		expect(disciplineBox("Elétrica")).toBeChecked();
		expect(disciplineBox("Hidráulica")).not.toBeChecked();
		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "Luz Forte Instalações");
		await userEvent.click(disciplineBox("Hidráulica"));
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(server.writes.map(({ method, body }) => [method, body])).toEqual([
			[
				"PATCH",
				{
					name: "Luz Forte Instalações",
					disciplineIds: [ELETRICA.id, HIDRAULICA.id],
				},
			],
		]);
		expect(
			rowOf("Luz Forte Instalações").getByText("Hidráulica"),
		).toBeVisible();
	});

	test("closes and says Empresa salva. without waiting for the list to be read again", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(
			combine(holdReadsAfterAWrite(server.writes), handler),
		);
		await userEvent.click(
			screen.getByRole("button", { name: /^Luz Forte Elétrica/ }),
		);

		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "Luz Forte Instalações");
		await userEvent.click(disciplineBox("Hidráulica"));
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(await screen.findByText("Empresa salva.")).toBeVisible();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(
			rowOf("Luz Forte Instalações").getByText("Hidráulica"),
		).toBeVisible();
	});

	test("keeps the disciplines just saved when the contractor is edited again before the list is read", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(
			combine(holdReadsAfterAWrite(server.writes), handler),
		);
		await userEvent.click(
			screen.getByRole("button", { name: /^Luz Forte Elétrica/ }),
		);
		await userEvent.click(disciplineBox("Hidráulica"));
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));
		await screen.findByText("Empresa salva.");

		await userEvent.click(
			screen.getByRole("button", { name: /^Luz Forte Elétrica/ }),
		);
		expect(disciplineBox("Hidráulica")).toBeChecked();
		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "Luz Forte Instalações");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() => expect(server.writes).toHaveLength(2));
		expect(server.writes[1]?.body).toEqual({
			name: "Luz Forte Instalações",
			disciplineIds: [ELETRICA.id, HIDRAULICA.id],
		});
	});

	test("shows the failure at once, without waiting for the list to be read again", async () => {
		const { handler, server } = contractorsScreenApi({
			answer: () => problem(500, "INTERNAL_ERROR"),
		});
		await openContractors(
			combine(holdReadsAfterAWrite(server.writes), handler),
		);
		await userEvent.click(
			screen.getByRole("button", { name: /^Luz Forte Elétrica/ }),
		);

		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "Luz Forte Instalações");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(
			await dialog().findByText(
				"Não foi possível salvar a empresa. Confira sua conexão e tente de novo.",
			),
		).toBeVisible();
		expect(dialog().getByRole("button", { name: "Salvar" })).toBeEnabled();
	});

	test("closes without a request when nothing changed", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);
		await userEvent.click(
			screen.getByRole("button", { name: /^Prime Instalações/ }),
		);

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(screen.queryByRole("dialog")).toBeNull();
		expect(server.writes).toEqual([]);
	});
});
