import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { problem } from "@/test/renderApp";
import {
	CHANGED,
	card,
	chooseFromMenu,
	listGoesOffline,
	openConfiguration,
	SUITE,
	tipologiaB,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("a tipologia renamed over an old version", () => {
	async function brunoRenames(
		options: Parameters<typeof typologiesApi>[0] = {},
	) {
		const api = typologiesApi(options);
		await openConfiguration(api.handler);
		await chooseFromMenu("Tipologia B", "Renomear");
		return api;
	}

	const dialog = () =>
		within(screen.getByRole("dialog", { name: "Renomear a tipologia" }));

	async function typeName(name: string) {
		const input = dialog().getByRole("textbox", { name: "Nome" });
		await userEvent.clear(input);
		await userEvent.type(input, name);
	}

	test("refuses it, keeps the name typed without offering the list, and sends the new version on the next save", async () => {
		const { writes, server } = await brunoRenames();
		server.saveElsewhere(tipologiaB.id, {
			rooms: [...tipologiaB.rooms, SUITE],
		});
		await typeName("Tipologia Y");

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		const alert = await dialog().findByText("A Tipologia B mudou");
		expect(alert).toBeInTheDocument();
		expect(dialog().getByText(CHANGED)).toBeInTheDocument();
		expect(dialog().getByRole("textbox", { name: "Nome" })).toHaveValue(
			"Tipologia Y",
		);
		expect(
			dialog().queryByRole("button", { name: "Ver a lista atual" }),
		).toBeNull();
		expect(nth(writes, 0).body).toEqual({ version: 1, name: "Tipologia Y" });

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Ações da Tipologia Y" }),
			).toBeInTheDocument(),
		);
		expect(nth(writes, 1).body).toEqual({ version: 2, name: "Tipologia Y" });
	});

	test("says the name the tipologia has now when someone renamed it first", async () => {
		const { server } = await brunoRenames();
		server.saveElsewhere(tipologiaB.id, { name: "Tipologia Z" });
		await typeName("Tipologia Y");

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(
			await dialog().findByText("A Tipologia Z mudou"),
		).toBeInTheDocument();
	});

	test("closes as renamed when only the answer of the rename was lost", async () => {
		const api = typologiesApi({
			answer: (_write, attempt) => {
				if (attempt !== 1) return undefined;
				api.server.saveElsewhere(tipologiaB.id, { name: "Tipologia Y" });
				return problem(500, "INTERNAL_ERROR");
			},
		});
		await openConfiguration(api.handler);
		await chooseFromMenu("Tipologia B", "Renomear");
		await typeName("Tipologia Y");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));
		await dialog().findByText(/Não foi possível salvar a tipologia/);

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Ações da Tipologia Y" }),
			).toBeInTheDocument(),
		);
		expect(screen.queryByText("A Tipologia B mudou")).toBeNull();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(api.writes).toHaveLength(2);
		expect(nth(api.writes, 1).body).toEqual({
			version: 1,
			name: "Tipologia Y",
		});
	});

	test("sends the version of its own rename when the list fails to reload after it", async () => {
		const api = typologiesApi({
			answer: () => {
				list.state.offline = true;
				return undefined;
			},
		});
		const list = listGoesOffline(api);
		await openConfiguration(list.handler);
		await chooseFromMenu("Tipologia B", "Renomear");
		await typeName("Tipologia Y");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		await chooseFromMenu("Tipologia Y", "Renomear");
		await typeName("Tipologia X");
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(screen.queryByText("A Tipologia Y mudou")).toBeNull();
		expect(nth(api.writes, 1).body).toEqual({
			version: 2,
			name: "Tipologia X",
		});
	});

	test("says the rename failed, not that someone else saved, when the list cannot be reloaded after the refusal", async () => {
		const api = typologiesApi();
		const list = listGoesOffline(api);
		await openConfiguration(list.handler);
		await chooseFromMenu("Tipologia B", "Renomear");
		api.server.saveElsewhere(tipologiaB.id, {
			rooms: [...tipologiaB.rooms, SUITE],
		});
		list.state.offline = true;
		await typeName("Tipologia Y");

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(
			await dialog().findByText(/Não foi possível salvar a tipologia/),
		).toBeInTheDocument();
		expect(dialog().queryByText("A Tipologia B mudou")).toBeNull();

		list.state.offline = false;
		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(
			await dialog().findByText("A Tipologia B mudou"),
		).toBeInTheDocument();
		expect(nth(api.writes, 1).body).toEqual({
			version: 1,
			name: "Tipologia Y",
		});
	});

	test("closes the dialog and says so when someone deleted the tipologia", async () => {
		const { server } = await brunoRenames();
		server.deleteElsewhere(tipologiaB.id);
		await typeName("Tipologia Y");

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(
			await screen.findByText("A Tipologia B foi excluída por outra pessoa."),
		).toBeInTheDocument();
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(card().queryByText("Tipologia B")).toBeNull();
	});
});
