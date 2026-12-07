import { ROOM_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { problem } from "@/test/renderApp";
import {
	addRoom,
	chooseFromMenu,
	field,
	openConfiguration,
	removeButtons,
	sentRooms,
	tipologiaA,
	tipologiaB,
	typologiesApi,
} from "@/test/typologiesSection";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("editing a tipologia in place (C4)", () => {
	test("lists the rooms one per row, each with Tirar, the field and how many units change", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Tipologia B", "Editar cômodos");

		expect(
			removeButtons().map((button) => button.getAttribute("aria-label")),
		).toEqual(["Tirar Sala", "Tirar Quarto", "Tirar Banheiro"]);
		expect(field()).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Adicionar" }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Salvar muda as 18 unidades da Tipologia B. Um local com alterações mantém o que foi mudado nele.",
			),
		).toBeInTheDocument();
		expect(screen.queryByText("Novo")).not.toBeInTheDocument();
	});

	test("marks Novo only on the rooms not saved yet", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");

		await addRoom("Lavabo");

		const lavabo = screen.getByText("Lavabo").closest("li");
		expect(
			within(lavabo ?? document.body).getByText("Novo"),
		).toBeInTheDocument();
		expect(screen.getAllByText("Novo")).toHaveLength(1);
	});

	test("speaks of common areas, of a single unit and of an unused tipologia", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Hall padrão", "Editar cômodos");
		expect(
			screen.getByText(
				"Salvar muda as 16 áreas comuns da Hall padrão. Um local com alterações mantém o que foi mudado nele.",
			),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		await chooseFromMenu("Duplex", "Editar cômodos");
		expect(
			screen.getByText(
				"Salvar muda 1 unidade da Duplex. Um local com alterações mantém o que foi mudado nele.",
			),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		await chooseFromMenu("Cobertura", "Editar cômodos");
		expect(
			screen.getByText("Nenhuma unidade usa a Cobertura ainda."),
		).toBeInTheDocument();
		expect(screen.getByText("Sem cômodo.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		await chooseFromMenu("Corredor", "Editar cômodos");
		expect(
			screen.getByText("Nenhuma área comum usa a Corredor ainda."),
		).toBeInTheDocument();
	});

	test("sends the whole ordered list with an id for the new room, toasts how many units changed and returns focus to the menu", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");

		await userEvent.type(field(), "  Lavabo {Enter}");
		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(
			await screen.findByText("Tipologia B salva. 18 unidades atualizadas."),
		).toBeInTheDocument();
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Ações da Tipologia B" }),
			).toHaveFocus(),
		);
		expect(writes).toHaveLength(1);
		expect(nth(writes, 0)).toMatchObject({
			method: "PATCH",
			path: `/typologies/${tipologiaB.id}`,
		});
		const rooms = sentRooms(nth(writes, 0));
		expect(rooms.slice(0, 3)).toEqual(tipologiaB.rooms);
		expect(nth(rooms, 3)).toEqual({
			id: expect.stringMatching(/^[0-9a-f-]{36}$/),
			name: "Lavabo",
		});
		expect(
			screen.queryByRole("combobox", { name: /^Novo cômodo da / }),
		).toBeNull();
	});

	test("says 1 área comum atualizada for a common-area tipologia of one", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Hall social", "Editar cômodos");

		await addRoom("Escada");
		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(
			await screen.findByText("Hall social salva. 1 área comum atualizada."),
		).toBeInTheDocument();
	});

	test("takes a room out of the list that is sent", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Editar cômodos");

		await userEvent.click(
			screen.getByRole("button", { name: "Tirar Despensa" }),
		);
		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		await waitFor(() => expect(writes).toHaveLength(1));
		expect(sentRooms(nth(writes, 0)).map(({ name }) => name)).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"Quarto",
			"Banheiro",
			"Suíte",
		]);
	});

	test("brings a room back with the id it had when the same name is added again", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Editar cômodos");

		await userEvent.click(
			screen.getByRole("button", { name: "Tirar Despensa" }),
		);
		await addRoom("despensa");
		await userEvent.click(screen.getByRole("button", { name: "Tirar Sacada" }));
		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		await waitFor(() => expect(writes).toHaveLength(1));
		expect(nth(sentRooms(nth(writes, 0)), 5)).toEqual(nth(tipologiaA.rooms, 6));
	});

	test("refuses a room the tipologia already has, ignoring accents", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Editar cômodos");

		await addRoom(" suite ");

		expect(
			await screen.findByText("Esse cômodo já está na tipologia."),
		).toBeInTheDocument();
		expect(writes).toEqual([]);
	});

	test("closes without sending anything when nothing changed", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Editar cômodos");

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		await waitFor(() => {
			expect(
				screen.queryByRole("combobox", { name: /^Novo cômodo da / }),
			).not.toBeInTheDocument();
		});
		expect(writes).toEqual([]);
	});

	test("drops the draft on Cancelar without asking, and returns focus to the menu", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Editar cômodos");
		await userEvent.click(screen.getByRole("button", { name: "Tirar Sala" }));

		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Ações da Tipologia A" }),
			).toHaveFocus(),
		);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		await chooseFromMenu("Tipologia A", "Editar cômodos");
		expect(
			screen.getByRole("button", { name: "Tirar Sala" }),
		).toBeInTheDocument();
		expect(writes).toEqual([]);
	});

	test("names the rooms a unit has that the tipologia cannot take over", async () => {
		const { handler } = typologiesApi({
			answer: () =>
				problem(409, ROOM_NAME_TAKEN, { names: ["Estar", "Varanda"] }),
		});
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Editar cômodos");
		await addRoom("Estar");

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		const alert = await screen.findByRole("alert");
		expect(
			within(alert).getByText("Não foi possível salvar"),
		).toBeInTheDocument();
		expect(
			within(alert).getByText(
				"A tipologia não pode ter os cômodos Estar, Varanda: uma unidade já tem cômodos com esses nomes. Renomeie os cômodos na unidade e tente de novo.",
			),
		).toBeInTheDocument();
	});

	test("lays Salvar and Cancelar side by side on the phone", async () => {
		setViewport("phone");
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Tipologia A", "Editar cômodos");

		expect(screen.getByRole("button", { name: "Salvar" }).parentElement).toBe(
			screen.getByRole("button", { name: "Cancelar" }).parentElement,
		);
	});
});
