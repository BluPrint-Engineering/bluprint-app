import { ROOM_NAME_TAKEN, ROOM_NOT_FOUND } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import {
	cozinha,
	lavanderia,
	locationApi,
	openRoomMenu,
	openUnit,
	sala,
	unit903,
	unitDetail,
} from "@/test/locationRooms";
import { json, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { setViewport } from "@/test/viewport";

afterEach(resetStubsAndToasts);

describe("renaming a room", () => {
	test("renames a room of the typology only in this unit, and says so (G3)", async () => {
		const renamed = { ...sala, name: "Sala de estar", renamed: true };
		const { handler, writes } = locationApi({
			details: { [unit903.id]: { rooms: [sala, cozinha] } },
			answer: () => json(unitDetail({ rooms: [renamed, cozinha], changes: 1 })),
		});
		await openUnit(handler);

		await openRoomMenu("Sala", "Renomear");

		const dialog = await screen.findByRole("dialog", {
			name: "Renomear o cômodo",
		});
		expect(dialog).toHaveTextContent(
			"Muda só nesta unidade. A tipologia continua com o nome dela.",
		);
		const field = within(dialog).getByRole("textbox", { name: "Nome" });
		expect(field).toHaveValue("Sala");
		await userEvent.clear(field);
		await userEvent.type(field, "Sala de estar");
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);

		await waitFor(() => {
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		});
		expect(await screen.findByText("Sala de estar")).toBeInTheDocument();
		expect(screen.getByText("1 alteração")).toBeInTheDocument();
		expect(writes).toEqual([
			{
				method: "PATCH",
				path: `/rooms/${sala.id}`,
				body: { name: "Sala de estar" },
			},
		]);
	});

	test("says the name is taken in the field and keeps the dialog open", async () => {
		const { handler } = locationApi({
			details: { [unit903.id]: { rooms: [sala, cozinha] } },
			answer: () => problem(409, ROOM_NAME_TAKEN, { names: ["Cozinha"] }),
		});
		await openUnit(handler);
		await openRoomMenu("Sala", "Renomear");
		const dialog = await screen.findByRole("dialog", {
			name: "Renomear o cômodo",
		});
		const field = within(dialog).getByRole("textbox", { name: "Nome" });

		await userEvent.clear(field);
		await userEvent.type(field, "Cozinha{Enter}");

		expect(
			await within(dialog).findByText("Esse cômodo já está na unidade."),
		).toBeInTheDocument();
		expect(dialog).toBeInTheDocument();
	});

	test("closes and says the room no longer exists when another session removed it", async () => {
		const details = { [unit903.id]: { rooms: [sala, lavanderia] } };
		const { handler } = locationApi({
			details,
			answer: () => {
				details[unit903.id] = { rooms: [sala] };
				return problem(404, ROOM_NOT_FOUND);
			},
		});
		await openUnit(handler);
		await openRoomMenu("Lavanderia", "Renomear");
		const dialog = await screen.findByRole("dialog", {
			name: "Renomear o cômodo",
		});
		const field = within(dialog).getByRole("textbox", { name: "Nome" });

		await userEvent.clear(field);
		await userEvent.type(field, "Despensa{Enter}");

		expect(
			await screen.findByText(
				"O cômodo Lavanderia não existe mais nesta unidade.",
			),
		).toBeInTheDocument();
		await waitFor(() => {
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		});
		expect(screen.queryByText(/Confira sua conexão/)).not.toBeInTheDocument();
	});

	test("closes without a request when the name did not change", async () => {
		const { handler, writes } = locationApi({
			details: { [unit903.id]: { rooms: [sala] } },
		});
		await openUnit(handler);
		await openRoomMenu("Sala", "Renomear");
		const dialog = await screen.findByRole("dialog", {
			name: "Renomear o cômodo",
		});

		await userEvent.type(
			within(dialog).getByRole("textbox", { name: "Nome" }),
			"{Enter}",
		);

		await waitFor(() => {
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		});
		expect(writes).toEqual([]);
	});

	test("opens as a bottom panel on a phone", async () => {
		setViewport("phone");
		const { handler } = locationApi({
			details: { [unit903.id]: { rooms: [lavanderia] } },
		});
		await openUnit(handler);

		await openRoomMenu("Lavanderia", "Renomear");

		const dialog = await screen.findByRole("dialog", {
			name: "Renomear o cômodo",
		});
		expect(dialog).toHaveTextContent(
			"O nome novo vale em todo lugar onde o cômodo aparece.",
		);
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeInTheDocument();
	});
});
