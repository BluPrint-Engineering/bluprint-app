import type { ProjectAccessRole } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import {
	addRoom,
	card,
	chooseFromMenu,
	copyDialog,
	copyList,
	group,
	nameField,
	OBRA,
	openConfiguration,
	removeButtons,
	roomsUnder,
	rowsOf,
	tipologiaA,
	typologiesApi,
	typologyWrites,
} from "@/test/typologiesSection";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("copying a tipologia", () => {
	test.each<ProjectAccessRole>(["admin", "manager", "assistant"])(
		"offers the %s Copiar between Editar cômodos and Renomear",
		async (role) => {
			const { handler } = typologiesApi({ summary: { ...OBRA, role } });
			await openConfiguration(handler);

			await userEvent.click(
				screen.getByRole("button", { name: "Ações da Cobertura" }),
			);

			expect(
				(await screen.findAllByRole("menuitem")).map(
					(item) => item.textContent,
				),
			).toEqual(["Editar cômodos", "Copiar", "Renomear", "Excluir tipologia"]);
			expect(
				screen.getByRole("menuitem", { name: "Copiar" }),
			).not.toHaveAttribute("aria-disabled");
		},
	);

	test("opens with the next free name selected, what it takes and the note (C3)", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Tipologia A", "Copiar");

		const dialog = copyDialog();
		expect(nameField()).toHaveValue("Tipologia A (cópia)");
		await waitFor(() => expect(nameField()).toHaveFocus());
		expect(nameField()).toHaveProperty("selectionStart", 0);
		expect(nameField()).toHaveProperty(
			"selectionEnd",
			"Tipologia A (cópia)".length,
		);
		expect(
			dialog.getByText(
				"Único na obra, entre as tipologias de unidade e de área comum.",
			),
		).toBeInTheDocument();
		expect(dialog.getByText("Leva 7 cômodos")).toBeInTheDocument();
		expect(copyList()).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"Quarto",
			"Banheiro",
			"Suíte",
			"Despensa",
		]);
		expect(
			dialog.getByText(
				"Depois de copiar, as duas mudam separadas. As disciplinas ficam em cada local, não na tipologia.",
			),
		).toBeInTheDocument();
		expect(dialog.getByRole("button", { name: "Copiar" })).toBeEnabled();
		expect(dialog.getByRole("button", { name: "Cancelar" })).toBeEnabled();
		expect(writes).toEqual([]);
	});

	test("says Leva 1 cômodo for a tipologia of one", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Corredor", "Copiar");

		expect(
			copyDialog("Corredor").getByText("Leva 1 cômodo"),
		).toBeInTheDocument();
		expect(copyList("Corredor")).toEqual(["Circulação"]);
	});

	test("focuses the name with the text selected on the phone too", async () => {
		setViewport("phone");
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Tipologia A", "Copiar");

		await waitFor(() => expect(nameField()).toHaveFocus());
		expect(nameField()).toHaveProperty("selectionStart", 0);
		expect(nameField()).toHaveProperty(
			"selectionEnd",
			"Tipologia A (cópia)".length,
		);
	});

	test("stacks the buttons on the phone with Copiar above Cancelar", async () => {
		setViewport("phone");
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Tipologia A", "Copiar");

		const copy = copyDialog().getByRole("button", { name: "Copiar" });
		const cancel = copyDialog().getByRole("button", { name: "Cancelar" });
		expect(copy.parentElement).toBe(cancel.parentElement);
		expect(
			copy.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	test("creates the copy with new ids and the rooms shown, at the end of the group, open and unused, and leaves the original alone", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Copiar");

		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		expect(
			await screen.findByText("Tipologia A (cópia) criada com 7 cômodos."),
		).toBeInTheDocument();
		const [sent] = typologyWrites(writes);
		expect(sent).toEqual({
			method: "POST",
			path: "/typologies",
			body: {
				id: expect.stringMatching(/^[0-9a-f-]{36}$/),
				name: "Tipologia A (cópia)",
				locationType: "unit",
				rooms: [
					"Sala",
					"Cozinha",
					"Sacada",
					"Quarto",
					"Banheiro",
					"Suíte",
					"Despensa",
				].map((name) => ({
					id: expect.stringMatching(/^[0-9a-f-]{36}$/),
					name,
				})),
			},
		});
		const body = sent?.body as {
			id: string;
			rooms: { id: string }[];
		};
		const original = new Set([
			tipologiaA.id,
			...tipologiaA.rooms.map(({ id }) => id),
		]);
		expect(
			[body.id, ...body.rooms.map(({ id }) => id)].filter((id) =>
				original.has(id),
			),
		).toEqual([]);
		expect(new Set(body.rooms.map(({ id }) => id)).size).toBe(7);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(rowsOf("Unidades")).toEqual([
			"Tipologia A",
			"Tipologia B",
			"Cobertura",
			"Duplex",
		]);
		const created = card().getByRole("button", {
			name: /^Tipologia A \(cópia\)/,
			expanded: true,
		});
		expect(within(created).getByText("7 cômodos ·")).toBeInTheDocument();
		expect(within(created).getByText("Sem uso")).toBeInTheDocument();
		expect(roomsUnder("Tipologia A \\(cópia\\)")).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"Quarto",
			"Banheiro",
			"Suíte",
			"Despensa",
		]);
		expect(
			group("Unidades")
				.getAllByRole("button", { expanded: true })
				.map((button) => button.firstElementChild?.textContent),
		).toEqual(["Tipologia A (cópia)"]);
		expect(group("Unidades").getByText("5 tipologias")).toBeInTheDocument();
		expect(
			group("Unidades").getByText("7 cômodos · 44 unidades"),
		).toBeInTheDocument();
		expect(
			card().queryByRole("combobox", { name: /^Novo cômodo/ }),
		).not.toBeInTheDocument();
		await waitFor(() => expect(created).toHaveFocus());
	});

	test("lands a copy of a common-area tipologia in Áreas comuns", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Hall padrão", "Copiar");

		await userEvent.click(
			copyDialog("Hall padrão").getByRole("button", { name: "Copiar" }),
		);

		expect(
			await screen.findByText("Hall padrão (cópia) criada com 3 cômodos."),
		).toBeInTheDocument();
		expect(nth(typologyWrites(writes), 0).body).toMatchObject({
			name: "Hall padrão (cópia)",
			locationType: "common_area",
		});
		expect(
			group("Áreas comuns").getByText("Hall padrão (cópia)"),
		).toBeInTheDocument();
		expect(
			group("Unidades").queryByText("Hall padrão (cópia)"),
		).not.toBeInTheDocument();
		expect(group("Áreas comuns").getByText("5 tipologias")).toBeInTheDocument();
	});

	test("says com 1 cômodo for a copy of one", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Corredor", "Copiar");

		await userEvent.click(
			copyDialog("Corredor").getByRole("button", { name: "Copiar" }),
		);

		expect(
			await screen.findByText("Corredor (cópia) criada com 1 cômodo."),
		).toBeInTheDocument();
	});

	test("suggests (cópia 2) when the first copy exists and counts the names of both catalogs", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Copiar");
		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));
		await screen.findByText("Tipologia A (cópia) criada com 7 cômodos.");

		await chooseFromMenu("Tipologia A", "Copiar");

		expect(nameField()).toHaveValue("Tipologia A (cópia 2)");
	});

	test("sends the name trimmed", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Copiar");

		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "  Tipologia Z  {Enter}");

		await screen.findByText("Tipologia Z criada com 7 cômodos.");
		expect(nth(typologyWrites(writes), 0).body).toMatchObject({
			name: "Tipologia Z",
		});
	});

	test("starts a new dialog with a fresh suggestion and fresh ids after a cancel", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Copiar");
		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "Rascunho");
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);

		await chooseFromMenu("Tipologia A", "Copiar");

		expect(nameField()).toHaveValue("Tipologia A (cópia)");
		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));
		await screen.findByText("Tipologia A (cópia) criada com 7 cômodos.");
		expect(typologyWrites(writes)).toHaveLength(1);
	});

	test("copies while another tipologia is in edit, which stays open", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		await addRoom("Lavabo");

		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Tipologia A" }),
		);
		expect(
			await screen.findByRole("menuitem", { name: "Copiar" }),
		).not.toHaveAttribute("aria-disabled");
		await userEvent.click(screen.getByRole("menuitem", { name: "Copiar" }));
		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		await screen.findByText("Tipologia A (cópia) criada com 7 cômodos.");
		expect(
			removeButtons().map((button) => button.getAttribute("aria-label")),
		).toEqual(["Tirar Sala", "Tirar Quarto", "Tirar Banheiro", "Tirar Lavabo"]);
		expect(
			screen.getAllByRole("combobox", { name: /^Novo cômodo/ }),
		).toHaveLength(1);
		expect(
			card().getByRole("button", {
				name: /^Tipologia A \(cópia\)/,
				expanded: true,
			}),
		).toBeInTheDocument();
		expect(writes.map(({ method }) => method)).toEqual(["POST"]);
	});

	test("shows the new row even when a search would have hidden it", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		await userEvent.type(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
			"Tipologia A",
		);
		await chooseFromMenu("Tipologia A", "Copiar");
		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "Garden{Enter}");

		await screen.findByText("Garden criada com 7 cômodos.");

		expect(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
		).toHaveValue("");
		expect(group("Unidades").getByText("Garden")).toBeInTheDocument();
	});
});
