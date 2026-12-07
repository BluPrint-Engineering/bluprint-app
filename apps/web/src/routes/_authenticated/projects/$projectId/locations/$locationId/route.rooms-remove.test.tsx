import { ROOM_NOT_FOUND } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import {
	cozinha,
	lavanderia,
	locationApi,
	OBRA,
	openRoomMenu,
	openUnit,
	roomNames,
	sacada,
	sacadaTaken,
	sala,
	unit903,
	unitDetail,
} from "@/test/locationRooms";
import { json, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

afterEach(resetStubsAndToasts);

describe("removing a room", () => {
	test("takes a room of the typology out of this unit and lists it under Tirados desta unidade", async () => {
		const { handler, writes } = locationApi({
			details: { [unit903.id]: { rooms: [sala, cozinha, sacada] } },
			answer: () =>
				json(
					unitDetail({
						rooms: [sala, cozinha],
						droppedRooms: [sacadaTaken],
						changes: 1,
					}),
				),
		});
		await openUnit(handler);

		await openRoomMenu("Sacada", "Remover desta unidade");

		const dropped = await screen.findByRole("list", {
			name: "Tirados desta unidade",
		});
		expect(within(dropped).getByText("Sacada")).toBeInTheDocument();
		expect(roomNames()).toEqual(["Sala", "Cozinha", "Adicionar cômodo"]);
		expect(writes).toEqual([
			{ method: "DELETE", path: `/rooms/${sacada.id}`, body: null },
		]);
	});

	test("offers Remover cômodo, not Remover desta unidade, on a room only the unit has", async () => {
		const { handler } = locationApi({
			details: { [unit903.id]: { rooms: [sala, lavanderia] } },
		});
		await openUnit(handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Ações do cômodo Lavanderia" }),
		);

		expect(
			await screen.findByRole("menuitem", { name: "Remover cômodo" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("menuitem", { name: "Remover desta unidade" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("menuitem", { name: "Renomear" }),
		).toBeInTheDocument();
	});

	test("removes a room only the unit has", async () => {
		const { handler, writes } = locationApi({
			details: { [unit903.id]: { rooms: [sala, lavanderia] } },
			answer: () => json(unitDetail({ rooms: [sala] })),
		});
		await openUnit(handler);

		await openRoomMenu("Lavanderia", "Remover cômodo");

		await waitFor(() => {
			expect(roomNames()).toEqual(["Sala", "Adicionar cômodo"]);
		});
		expect(writes[0]).toMatchObject({
			method: "DELETE",
			path: `/rooms/${lavanderia.id}`,
		});
	});

	test("toasts when the removal fails, and the room stays", async () => {
		const { handler } = locationApi({
			details: { [unit903.id]: { rooms: [sala, lavanderia] } },
			answer: () => problem(500, "INTERNAL_ERROR"),
		});
		await openUnit(handler);

		await openRoomMenu("Lavanderia", "Remover cômodo");

		expect(
			await screen.findByText(
				"Não foi possível remover o cômodo Lavanderia. Confira sua conexão e tente de novo.",
			),
		).toBeInTheDocument();
		expect(roomNames()).toContain("LavanderiaSó desta unidade");
	});

	test("says the room no longer exists when another session already removed it", async () => {
		const details = { [unit903.id]: { rooms: [sala, lavanderia] } };
		const { handler } = locationApi({
			details,
			answer: () => {
				details[unit903.id] = { rooms: [sala] };
				return problem(404, ROOM_NOT_FOUND);
			},
		});
		await openUnit(handler);

		await openRoomMenu("Lavanderia", "Remover cômodo");

		expect(
			await screen.findByText(
				"O cômodo Lavanderia não existe mais nesta unidade.",
			),
		).toBeInTheDocument();
		expect(screen.queryByText(/Confira sua conexão/)).not.toBeInTheDocument();
	});

	test("reloads the room when it is already gone", async () => {
		const { handler } = locationApi({
			details: { [unit903.id]: { rooms: [sala, lavanderia] } },
			answer: () => problem(404, "ROOM_NOT_FOUND"),
		});
		const { fetchMock } = await openUnit(handler);
		const reads = () =>
			fetchMock.mock.calls.filter(
				([input, init]) =>
					String(input) ===
						`/api/projects/${OBRA.id}/locations/${unit903.id}` &&
					(init?.method ?? "GET") === "GET",
			).length;
		const before = reads();

		await openRoomMenu("Lavanderia", "Remover cômodo");

		await waitFor(() => {
			expect(reads()).toBeGreaterThan(before);
		});
	});
});
