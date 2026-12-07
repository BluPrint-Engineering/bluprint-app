import { LOCATION_NOT_FOUND, PROJECT_DELIVERED } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	addField,
	lavanderia,
	locationApi,
	OBRA,
	openAddField,
	openRoomMenu,
	openUnit,
	sala,
	unit903,
} from "@/test/locationRooms";
import { type ApiHandler, json, problem } from "@/test/renderApp";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("a project delivered under an old tab", () => {
	test("turns the page read-only when a write answers PROJECT_DELIVERED", async () => {
		let delivered = false;
		const base = locationApi({
			details: { [unit903.id]: { rooms: [sala, lavanderia], changes: 1 } },
			answer: () => {
				delivered = true;
				return problem(409, PROJECT_DELIVERED);
			},
		});
		const handler: ApiHandler = (url, init) =>
			url.pathname === `/api/projects/${OBRA.id}` && delivered
				? json({ ...OBRA, status: "delivered" })
				: base.handler(url, init);
		await openUnit(handler);

		await openRoomMenu("Lavanderia", "Remover cômodo");

		await waitFor(() => {
			expect(
				screen.queryByRole("button", { name: "Adicionar cômodo" }),
			).not.toBeInTheDocument();
		});
		expect(
			screen.queryByRole("button", { name: "Trocar tipologia" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /Ações do cômodo/ }),
		).not.toBeInTheDocument();
	});

	test("reloads the location when it was removed under the page", async () => {
		let removed = false;
		const base = locationApi({
			answer: () => {
				removed = true;
				return problem(404, LOCATION_NOT_FOUND);
			},
		});
		const handler: ApiHandler = (url, init) =>
			removed &&
			url.pathname === `/api/projects/${OBRA.id}/locations/${unit903.id}`
				? problem(404, LOCATION_NOT_FOUND)
				: base.handler(url, init);
		await openUnit(handler);

		await openAddField();
		await userEvent.type(addField(), "Varanda{Enter}");

		expect(await screen.findByText("Local não encontrado")).toBeInTheDocument();
	});
});
