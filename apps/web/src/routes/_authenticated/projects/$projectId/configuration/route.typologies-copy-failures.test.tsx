import { TYPOLOGY_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { type ApiHandler, json, problem } from "@/test/renderApp";
import {
	chooseFromMenu,
	copyDialog,
	deferred,
	EIGHT,
	group,
	nameField,
	OBRA,
	openConfiguration,
	sentRooms,
	tipologiaA,
	typologiesApi,
	typologyWrites,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("copying a tipologia", () => {
	test.each([
		["", "Informe o nome."],
		["  ", "Informe o nome."],
		["tipologia  b", "Esse nome já existe nesta obra."],
		["Hall  Padrão", "Esse nome já existe nesta obra."],
		["TIPOLOGIA Á", "Esse nome já existe nesta obra."],
	])(
		"refuses %j before sending: %s, and clears it on typing (C3b)",
		async (typed, message) => {
			const { handler, writes } = typologiesApi();
			await openConfiguration(handler);
			await chooseFromMenu("Tipologia A", "Copiar");
			await userEvent.clear(nameField());
			if (typed !== "") await userEvent.type(nameField(), typed);

			await userEvent.click(
				copyDialog().getByRole("button", { name: "Copiar" }),
			);

			expect(await copyDialog().findByText(message)).toBeInTheDocument();
			expect(
				copyDialog().queryByText(
					"Único na obra, entre as tipologias de unidade e de área comum.",
				),
			).not.toBeInTheDocument();
			expect(nameField()).toHaveAttribute("aria-invalid", "true");
			expect(writes).toEqual([]);

			await userEvent.type(nameField(), "x");

			expect(copyDialog().queryByText(message)).not.toBeInTheDocument();
			expect(
				copyDialog().getByText(
					"Único na obra, entre as tipologias de unidade e de área comum.",
				),
			).toBeInTheDocument();
		},
	);

	test("shows the same error when the server finds the name taken, keeping the dialog", async () => {
		const { handler } = typologiesApi({
			answer: () =>
				problem(409, TYPOLOGY_NAME_TAKEN, { names: ["Tipologia A (cópia)"] }),
		});
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Copiar");

		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		expect(
			await copyDialog().findByText("Esse nome já existe nesta obra."),
		).toBeInTheDocument();
		expect(nameField()).toHaveValue("Tipologia A (cópia)");
		expect(copyDialog().getByRole("button", { name: "Copiar" })).toBeEnabled();
	});

	test("locks both buttons and the field while sending", async () => {
		const pending = deferred();
		const { handler } = typologiesApi({ answer: () => pending.promise });
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Copiar");

		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		const sending = await copyDialog().findByRole("button", {
			name: "Copiando…",
		});
		expect(sending).toBeDisabled();
		expect(
			copyDialog().getByRole("button", { name: "Cancelar" }),
		).toBeDisabled();
		expect(nameField()).toBeDisabled();
		pending.resolve(
			new Response(
				JSON.stringify({
					...tipologiaA,
					id: "0190a000-0000-7000-8000-0000000000a1",
				}),
				{ status: 201 },
			),
		);
		await screen.findByText("Tipologia A criada com 7 cômodos.");
	});

	test("keeps the name on a network failure and sends the same ids again, creating one copy", async () => {
		const { handler, writes } = typologiesApi({
			answer: (_write, attempt) =>
				attempt === 1
					? Promise.reject(new TypeError("Failed to fetch"))
					: undefined,
		});
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Copiar");
		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "Tipologia Z");

		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		const alert = await screen.findByRole("alert");
		expect(
			within(alert).getByText("Não foi possível copiar"),
		).toBeInTheDocument();
		expect(
			within(alert).getByText(
				"A cópia não foi criada. Confira a conexão e tente de novo.",
			),
		).toBeInTheDocument();
		expect(nameField()).toHaveValue("Tipologia Z");
		expect(copyDialog().getByRole("button", { name: "Copiar" })).toBeEnabled();

		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		await screen.findByText("Tipologia Z criada com 7 cômodos.");
		expect(writes).toHaveLength(2);
		expect(nth(writes, 1)).toEqual(nth(writes, 0));
		expect(group("Unidades").getByText("5 tipologias")).toBeInTheDocument();
	});

	test("sends the same id again when the copy was created but its answer was lost, creating one copy", async () => {
		const server = typologiesApi();
		let answerLost = false;
		const handler: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			if (init?.method !== "POST" || answerLost) return reply;
			answerLost = true;
			return Promise.reject(new TypeError("Failed to fetch"));
		};
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia A", "Copiar");
		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "Tipologia Z");

		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		await screen.findByText("Não foi possível copiar");
		await screen.findByText("5 tipologias");

		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		await screen.findByText("Tipologia Z criada com 7 cômodos.");
		expect(server.writes).toHaveLength(2);
		expect(nth(server.writes, 1)).toEqual(nth(server.writes, 0));
		expect(group("Unidades").getByText("5 tipologias")).toBeInTheDocument();
	});

	test("creates what the dialog showed when the original changed meanwhile", async () => {
		const shorter = {
			...tipologiaA,
			rooms: tipologiaA.rooms.filter(({ name }) => name !== "Sacada"),
		};
		const { handler, writes } = typologiesApi();
		let changed = false;
		const { fetchMock } = await openConfiguration((url, init) =>
			changed &&
			url.pathname === `/api/projects/${OBRA.id}/typologies` &&
			(init?.method ?? "GET") === "GET"
				? json({
						typologies: EIGHT.map((each) =>
							each.id === tipologiaA.id ? shorter : each,
						),
					})
				: handler(url, init),
		);
		await chooseFromMenu("Tipologia A", "Copiar");
		const lists = () =>
			fetchMock.mock.calls.filter(
				([input, init]) =>
					String(input).endsWith("/typologies") &&
					(init?.method ?? "GET") === "GET",
			).length;
		const before = lists();

		changed = true;
		window.dispatchEvent(new Event("visibilitychange"));
		await waitFor(() => expect(lists()).toBeGreaterThan(before));
		expect(copyDialog().getByText("Leva 7 cômodos")).toBeInTheDocument();
		await userEvent.click(copyDialog().getByRole("button", { name: "Copiar" }));

		await screen.findByText("Tipologia A (cópia) criada com 7 cômodos.");
		expect(
			sentRooms(nth(typologyWrites(writes), 0)).map(({ name }) => name),
		).toContain("Sacada");
		expect(
			group("Unidades").getByText("6 cômodos · 44 unidades"),
		).toBeInTheDocument();
	});

	test.each([
		[
			"Cancelar",
			() => userEvent.click(screen.getByRole("button", { name: "Cancelar" })),
		],
		["Esc", () => userEvent.keyboard("{Escape}")],
		[
			"a tap outside",
			() =>
				userEvent.click(
					document.body.querySelector("[data-slot='dialog-overlay']") ??
						document.body,
				),
		],
	])(
		"creates nothing on %s and returns focus to the menu of the tipologia",
		async (_how, leave) => {
			const { handler, writes } = typologiesApi();
			await openConfiguration(handler);
			await chooseFromMenu("Tipologia A", "Copiar");

			await leave();

			await waitFor(() =>
				expect(
					screen.queryByRole("dialog", { name: "Copiar Tipologia A" }),
				).not.toBeInTheDocument(),
			);
			expect(writes).toEqual([]);
			await waitFor(() =>
				expect(
					screen.getByRole("button", { name: "Ações da Tipologia A" }),
				).toHaveFocus(),
			);
			expect(group("Unidades").getByText("4 tipologias")).toBeInTheDocument();
			expect(
				group("Unidades").getByText("7 cômodos · 44 unidades"),
			).toBeInTheDocument();
		},
	);
});
