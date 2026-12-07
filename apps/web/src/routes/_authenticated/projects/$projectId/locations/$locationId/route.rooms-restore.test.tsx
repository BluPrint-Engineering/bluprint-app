import { ROOM_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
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

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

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
