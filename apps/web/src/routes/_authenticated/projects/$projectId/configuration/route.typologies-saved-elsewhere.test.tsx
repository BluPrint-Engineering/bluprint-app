import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { problem } from "@/test/renderApp";
import {
	addRoom,
	CHANGED,
	card,
	chooseFromMenu,
	field,
	listGoesOffline,
	openConfiguration,
	removeButtons,
	SUITE,
	sentRooms,
	tipologiaB,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

const tags = () =>
	removeButtons().map((button) => button.getAttribute("aria-label"));

describe("a tipologia saved by someone else meanwhile", () => {
	async function brunoEditsRooms(
		options: Parameters<typeof typologiesApi>[0] = {},
	) {
		const api = typologiesApi(options);
		await openConfiguration(api.handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		return api;
	}

	async function brunoLosesLavabo() {
		const api = await brunoEditsRooms();
		api.server.saveElsewhere(tipologiaB.id, {
			rooms: [...tipologiaB.rooms, SUITE],
		});
		await userEvent.click(screen.getByRole("button", { name: "Tirar Quarto" }));
		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
		await screen.findByText("A Tipologia B mudou");
		return api;
	}

	test("refuses the save, keeps the draft and warns without a failure alert", async () => {
		const { writes } = await brunoLosesLavabo();

		expect(writes).toHaveLength(1);
		expect(nth(writes, 0).body).toMatchObject({ version: 1 });
		expect(screen.getByText(CHANGED)).toBeInTheDocument();
		expect(tags()).toEqual(["Tirar Sala", "Tirar Banheiro"]);
		expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
		expect(screen.queryByText("Não foi possível salvar")).toBeNull();
		expect(
			screen.getByRole("button", { name: "Ver a lista atual" }),
		).toBeInTheDocument();
	});

	test("shows the list of the server on Ver a lista atual, and closes without sending on Salvar", async () => {
		const { writes } = await brunoLosesLavabo();

		await userEvent.click(
			screen.getByRole("button", { name: "Ver a lista atual" }),
		);

		expect(tags()).toEqual([
			"Tirar Sala",
			"Tirar Quarto",
			"Tirar Banheiro",
			"Tirar Suíte",
		]);
		expect(screen.queryByText("A Tipologia B mudou")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
		await waitFor(() =>
			expect(
				screen.queryByRole("combobox", { name: /^Novo cômodo/ }),
			).toBeNull(),
		);
		expect(writes).toHaveLength(1);
	});

	test("writes over it with the new version when saved again without seeing the list", async () => {
		const { writes, server } = await brunoLosesLavabo();

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(
			await screen.findByText("Tipologia B salva. 18 unidades atualizadas."),
		).toBeInTheDocument();
		expect(writes).toHaveLength(2);
		expect(nth(writes, 1).body).toMatchObject({ version: 2 });
		expect(
			server
				.typologies()
				.find(({ id }) => id === tipologiaB.id)
				?.rooms.map(({ name }) => name),
		).toEqual(["Sala", "Banheiro"]);
	});

	test("tells the name the tipologia has now when someone renamed it", async () => {
		const { server } = await brunoEditsRooms();
		server.saveElsewhere(tipologiaB.id, { name: "Tipologia Z" });
		await addRoom("Lavabo");

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(await screen.findByText("A Tipologia Z mudou")).toBeInTheDocument();
		expect(tags()).toEqual([
			"Tirar Sala",
			"Tirar Quarto",
			"Tirar Banheiro",
			"Tirar Lavabo",
		]);
	});

	test("closes as saved when only the answer of the save was lost", async () => {
		const api = typologiesApi({
			answer: (write, attempt) => {
				if (attempt !== 1) return undefined;
				api.server.saveElsewhere(tipologiaB.id, { rooms: sentRooms(write) });
				return problem(500, "INTERNAL_ERROR");
			},
		});
		await openConfiguration(api.handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		await userEvent.type(field(), "Lavabo{Enter}");
		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
		await userEvent.click(
			await screen.findByRole("button", { name: "Tentar de novo" }),
		);

		expect(await screen.findByText("Tipologia B salva.")).toBeInTheDocument();
		expect(screen.queryByText("A Tipologia B mudou")).toBeNull();
		await waitFor(() =>
			expect(
				screen.queryByRole("combobox", { name: /^Novo cômodo/ }),
			).toBeNull(),
		);
		expect(api.writes).toHaveLength(2);
		expect(nth(api.writes, 1).body).toMatchObject({ version: 1 });
	});

	test("says the save failed, not that someone else saved, when the list cannot be reloaded after the refusal", async () => {
		const api = typologiesApi();
		const list = listGoesOffline(api);
		await openConfiguration(list.handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		api.server.saveElsewhere(tipologiaB.id, {
			rooms: [...tipologiaB.rooms, SUITE],
		});
		list.state.offline = true;
		await userEvent.click(screen.getByRole("button", { name: "Tirar Quarto" }));

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(
			await screen.findByText("Não foi possível salvar"),
		).toBeInTheDocument();
		expect(screen.queryByText("A Tipologia B mudou")).toBeNull();
		expect(tags()).toEqual(["Tirar Sala", "Tirar Banheiro"]);

		list.state.offline = false;
		await userEvent.click(
			screen.getByRole("button", { name: "Tentar de novo" }),
		);

		expect(await screen.findByText("A Tipologia B mudou")).toBeInTheDocument();
		expect(nth(api.writes, 1).body).toMatchObject({ version: 1 });
	});

	test("closes the edit and says so when someone deleted the tipologia", async () => {
		const { server } = await brunoEditsRooms();
		server.deleteElsewhere(tipologiaB.id);
		await addRoom("Lavabo");

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(
			await screen.findByText("A Tipologia B foi excluída por outra pessoa."),
		).toBeInTheDocument();
		await waitFor(() => expect(card().queryByText("Tipologia B")).toBeNull());
		expect(screen.queryByRole("combobox", { name: /^Novo cômodo/ })).toBeNull();
		expect(
			screen.getByRole("button", { name: "Nova tipologia" }),
		).not.toHaveAttribute("aria-disabled");
	});

	test("closes the edit when someone deleted the tipologia even if the list cannot be reloaded", async () => {
		const api = typologiesApi();
		const list = listGoesOffline(api);
		await openConfiguration(list.handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		api.server.deleteElsewhere(tipologiaB.id);
		list.state.offline = true;
		await addRoom("Lavabo");

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(
			await screen.findByText("A Tipologia B foi excluída por outra pessoa."),
		).toBeInTheDocument();
		await waitFor(() =>
			expect(
				screen.queryByRole("combobox", { name: /^Novo cômodo/ }),
			).toBeNull(),
		);
		expect(api.writes).toHaveLength(1);
	});
});
