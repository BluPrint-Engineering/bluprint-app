import { ROOM_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import {
	addField,
	lavanderia,
	locationApi,
	ninth,
	OBRA,
	openAddField,
	openUnit,
	sala,
	structure,
	unit903,
	unitDetail,
} from "@/test/locationRooms";
import { nth } from "@/test/nth";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { locationIn, room } from "@/test/structureApi/builders";

const hall = nth(ninth.commonAreas, 0);

const addFieldMarkedInvalid = () =>
	expect(
		screen
			.getByText("Adicionar cômodo", { selector: "label" })
			.closest("[data-slot=field]"),
	).toHaveAttribute("data-invalid", "true");

const addFieldGone = () =>
	expect(
		screen.queryByRole("combobox", { name: "Adicionar cômodo" }),
	).not.toBeInTheDocument();

afterEach(resetStubsAndToasts);

describe("adding a room (U3)", () => {
	test("opens the field in the list with the focus on it, and Fechar closes it back to the button", async () => {
		const { handler, writes } = locationApi({
			details: { [unit903.id]: { rooms: [sala] } },
		});
		await openUnit(handler);

		await openAddField();

		expect(addField()).toHaveFocus();
		expect(screen.getByRole("button", { name: "Adicionar" })).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
		addFieldGone();
		expect(
			screen.getByRole("button", { name: "Adicionar cômodo" }),
		).toHaveFocus();
		expect(writes).toEqual([]);
	});

	test("closes the field with Escape once the list is closed", async () => {
		const { handler, writes } = locationApi();
		await openUnit(handler);
		await openAddField();

		await userEvent.type(addField(), "co");
		await userEvent.keyboard("{Escape}");
		expect(
			screen.queryByRole("listbox", { name: "Sugestões de cômodo" }),
		).not.toBeInTheDocument();
		expect(addField()).toHaveValue("co");
		await userEvent.keyboard("{Escape}");

		addFieldGone();
		expect(writes).toEqual([]);
	});

	test("adds the room with an id the client chose and the trimmed name, and stays open for the next", async () => {
		const { handler, writes } = locationApi({
			details: { [unit903.id]: { rooms: [sala] } },
			answer: () =>
				json(unitDetail({ rooms: [sala, lavanderia], changes: 1 }), 201),
		});
		await openUnit(handler);
		await openAddField();

		await userEvent.type(addField(), "  Lavanderia {Enter}");

		expect(await screen.findByText("Lavanderia")).toBeInTheDocument();
		expect(writes).toHaveLength(1);
		const [write] = writes;
		expect(write).toMatchObject({
			method: "POST",
			path: `/locations/${unit903.id}/rooms`,
		});
		expect(write?.body).toEqual({
			id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
			name: "Lavanderia",
		});
		await waitFor(() => expect(addField()).toHaveValue(""));
		expect(addField()).toHaveFocus();
		expect(screen.getByText("1 alteração")).toBeInTheDocument();
	});

	test("offers the fixed names and the ones the obra uses, and adds the one that is tapped", async () => {
		const { handler, writes } = locationApi({
			details: { [hall.id]: { rooms: [room("Salão de festas")] } },
			usedNames: ["Salão", "Casa", "Box 1"],
			answer: () =>
				json(
					{
						...locationIn(structure, hall.id, {
							[hall.id]: { rooms: [room("Salão de festas"), room("Sacada")] },
						}),
					},
					201,
				),
		});
		stubApi(signedIn, { api: handler });
		renderAt(`/projects/${OBRA.id}/locations/${hall.id}?tab=local`);
		await screen.findByRole("heading", { level: 1, name: "Hall" });
		await openAddField();

		await userEvent.type(addField(), "sa");

		const list = await screen.findByRole("listbox", {
			name: "Sugestões de cômodo",
		});
		const texts = (group: string) =>
			within(within(list).getByRole("group", { name: group }))
				.getAllByRole("option")
				.map((option) => option.textContent);
		expect(texts("Sugestões")).toEqual(["Sala", "Sacada"]);
		expect(texts("Usados nesta obra")).toEqual(["Salão"]);
		expect(texts("Já está aqui")).toEqual(["Salão de festas"]);
		expect(
			within(list).getByRole("option", { name: "Salão de festas" }),
		).toHaveAttribute("aria-disabled", "true");
		expect(
			within(list).getByRole("option", { name: "Adicionar “sa”" }),
		).toBeInTheDocument();
		expect(writes).toEqual([]);

		await userEvent.click(within(list).getByRole("option", { name: "Sacada" }));

		await waitFor(() => expect(writes).toHaveLength(1));
		expect(writes[0]?.body).toMatchObject({ name: "Sacada" });
		await waitFor(() => expect(addField()).toHaveValue(""));
		expect(addField()).toHaveFocus();
	});

	test("reads the names the obra uses again after a room is added", async () => {
		const { handler } = locationApi({
			details: { [unit903.id]: { rooms: [sala] } },
			answer: () => json(unitDetail({ rooms: [sala, lavanderia] }), 201),
		});
		const { fetchMock } = await openUnit(handler);
		const reads = () =>
			fetchMock.mock.calls.filter(([input]) =>
				String(input).endsWith("/room-names"),
			).length;
		await openAddField();
		await waitFor(() => expect(reads()).toBe(1));

		await userEvent.type(addField(), "Lavanderia{Enter}");

		await waitFor(() => expect(reads()).toBe(2));
	});

	test("adds the known spelling when the typed text is the same name", async () => {
		const { handler, writes } = locationApi({
			details: { [unit903.id]: { rooms: [sala] } },
			usedNames: ["Box 1"],
			answer: () => json(unitDetail({ rooms: [sala, lavanderia] }), 201),
		});
		await openUnit(handler);
		await openAddField();

		await userEvent.type(addField(), "box 1{Enter}");

		await waitFor(() => expect(writes).toHaveLength(1));
		expect(writes[0]?.body).toMatchObject({ name: "Box 1" });
	});

	test("says the name is already in the unit before sending, and keeps what was typed", async () => {
		const { handler, writes } = locationApi({
			details: { [unit903.id]: { rooms: [sala] } },
		});
		await openUnit(handler);
		await openAddField();

		await userEvent.type(addField(), "sala{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Esse cômodo já está na unidade.",
		);
		expect(addField()).toHaveValue("sala");
		expect(addField()).toBeInvalid();
		addFieldMarkedInvalid();
		expect(writes).toEqual([]);
	});

	test("says the name is taken when the unit made a room of that name since", async () => {
		const { handler } = locationApi({
			details: { [unit903.id]: { rooms: [sala] } },
			answer: () => problem(409, ROOM_NAME_TAKEN, { names: ["Despensa"] }),
		});
		await openUnit(handler);
		await openAddField();

		await userEvent.type(addField(), "Despensa{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Esse cômodo já está na unidade.",
		);
		expect(addField()).toHaveValue("Despensa");
		addFieldMarkedInvalid();
	});

	test("sends nothing for an empty field", async () => {
		const { handler, writes } = locationApi();
		await openUnit(handler);
		await openAddField();

		await userEvent.type(addField(), "   {Enter}");

		expect(screen.getByRole("button", { name: "Adicionar" })).toBeDisabled();
		expect(writes).toEqual([]);
	});

	test("says it could not add when the request fails, and keeps the form", async () => {
		const { handler } = locationApi({
			answer: () => problem(500, "INTERNAL_ERROR"),
		});
		await openUnit(handler);
		await openAddField();

		await userEvent.type(addField(), "Varanda{Enter}");

		expect(
			await screen.findByText(
				"Não foi possível adicionar o cômodo. Confira sua conexão e tente de novo.",
			),
		).toBeInTheDocument();
		expect(addField()).toHaveValue("Varanda");
	});

	test("retries a failed name with the same id, and sends a new name or a reopened form with a new one", async () => {
		const { handler, writes } = locationApi({
			answer: () => problem(500, "INTERNAL_ERROR"),
		});
		await openUnit(handler);
		const failure =
			"Não foi possível adicionar o cômodo. Confira sua conexão e tente de novo.";
		const sent = async (count: number) => {
			await screen.findByText(failure);
			await waitFor(() => expect(writes).toHaveLength(count));
		};
		await openAddField();

		await userEvent.type(addField(), "Lavanderia{Enter}");
		await sent(1);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));
		await sent(2);
		await userEvent.clear(addField());
		await userEvent.type(addField(), "Despensa{Enter}");
		await sent(3);
		await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
		await openAddField();
		await userEvent.type(addField(), "Despensa{Enter}");
		await sent(4);

		const ids = writes.map((write) => (write.body as { id: string }).id);
		expect(ids[1]).toBe(ids[0]);
		expect(new Set([ids[0], ids[2], ids[3]]).size).toBe(3);
	});

	test("adds a room to a common area and names it in the error (U5)", async () => {
		const { handler, writes } = locationApi({
			details: { [hall.id]: { rooms: [room("Banheiro")] } },
			answer: () => problem(409, ROOM_NAME_TAKEN, { names: ["Lavabo"] }),
		});
		stubApi(signedIn, { api: handler });
		renderAt(`/projects/${OBRA.id}/locations/${hall.id}?tab=local`);
		await screen.findByRole("heading", { level: 1, name: "Hall" });

		await openAddField();
		await userEvent.type(addField(), "Banheiro{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Esse cômodo já está na área comum.",
		);
		expect(writes).toEqual([]);
		await userEvent.clear(addField());
		await userEvent.type(addField(), "Banheíro{Enter}");
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Esse cômodo já está na área comum.",
		);
		expect(writes).toEqual([]);
		await userEvent.clear(addField());
		await userEvent.type(addField(), "Lavabo{Enter}");
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Esse cômodo já está na área comum.",
		);
		expect(writes[0]?.path).toBe(`/locations/${hall.id}/rooms`);
	});
});
