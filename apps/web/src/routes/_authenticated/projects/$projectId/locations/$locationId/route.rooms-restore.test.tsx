import {
	type LocationDetail,
	ROOM_NAME_TAKEN,
	ROOM_NOT_FOUND,
} from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import {
	cozinha,
	locationApi,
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

describe("giving a room back", () => {
	test("brings back a room the unit took out", async () => {
		const { handler, writes } = locationApi({
			details: {
				[unit903.id]: {
					rooms: [sala, cozinha],
					droppedRooms: [sacadaTaken],
					changes: 1,
				},
			},
			answer: () => json(unitDetail({ rooms: [sala, cozinha, sacada] })),
		});
		await openUnit(handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Devolver o cômodo Sacada" }),
		);

		await waitFor(() => {
			expect(roomNames()).toEqual([
				"Sala",
				"Cozinha",
				"Sacada",
				"Adicionar cômodo",
			]);
		});
		expect(
			screen.queryByRole("list", { name: "Tirados desta unidade" }),
		).not.toBeInTheDocument();
		expect(writes).toEqual([
			{
				method: "DELETE",
				path: `/locations/${unit903.id}/dropped-rooms/${sacadaTaken.typologyRoomId}`,
				body: null,
			},
		]);
	});

	test("says the room is already back when another session gave it back", async () => {
		const details = {
			[unit903.id]: {
				rooms: [sala, cozinha],
				droppedRooms: [sacadaTaken],
				changes: 1,
			},
		};
		const { handler } = locationApi({
			details,
			answer: () => {
				details[unit903.id] = {
					rooms: [
						sala,
						cozinha,
						{ ...sacada, typologyRoomId: sacadaTaken.typologyRoomId },
					],
					droppedRooms: [],
					changes: 0,
				};
				return problem(404, ROOM_NOT_FOUND);
			},
		});
		await openUnit(handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Devolver o cômodo Sacada" }),
		);

		expect(
			await screen.findByText(
				"O cômodo Sacada já está de volta nesta unidade.",
			),
		).toBeInTheDocument();
		expect(screen.queryByText(/não existe mais/)).not.toBeInTheDocument();
		expect(screen.queryByText(/Confira sua conexão/)).not.toBeInTheDocument();
	});

	test("says the room no longer exists when another session left the unit without a typology", async () => {
		const details: Record<string, Partial<LocationDetail>> = {
			[unit903.id]: {
				rooms: [sala, cozinha],
				droppedRooms: [sacadaTaken],
				changes: 1,
			},
		};
		const { handler } = locationApi({
			details,
			answer: () => {
				details[unit903.id] = {
					typology: null,
					rooms: [sala, cozinha].map((own) => ({
						...own,
						typologyRoomId: null,
					})),
					droppedRooms: [],
					changes: 0,
				};
				return problem(404, ROOM_NOT_FOUND);
			},
		});
		await openUnit(handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Devolver o cômodo Sacada" }),
		);

		expect(
			await screen.findByText("O cômodo Sacada não existe mais nesta unidade."),
		).toBeInTheDocument();
		expect(screen.queryByText(/já está de volta/)).not.toBeInTheDocument();
		expect(screen.queryByText(/Confira sua conexão/)).not.toBeInTheDocument();
	});

	test("toasts that the name is taken when the unit made a room of that name since", async () => {
		const { handler } = locationApi({
			details: {
				[unit903.id]: { rooms: [sala], droppedRooms: [sacadaTaken] },
			},
			answer: () => problem(409, ROOM_NAME_TAKEN, { names: ["Sacada"] }),
		});
		await openUnit(handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Devolver o cômodo Sacada" }),
		);

		expect(
			await screen.findByText(
				"Não foi possível devolver o cômodo Sacada. Esse cômodo já está na unidade.",
			),
		).toBeInTheDocument();
	});
});
