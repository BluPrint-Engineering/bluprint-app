import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import {
	cozinha,
	lavanderia,
	locationApi,
	ninth,
	OBRA,
	openUnit,
	roomNames,
	sacadaTaken,
	sala,
	unit903,
	unitDetail,
} from "@/test/locationRooms";
import { nth } from "@/test/nth";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const unit904 = nth(ninth.units, 1);

afterEach(resetStubsAndToasts);

describe("voltar à tipologia", () => {
	test("is offered only when the unit has changes, and drops them", async () => {
		const { handler, writes } = locationApi({
			details: {
				[unit903.id]: {
					rooms: [sala, cozinha, lavanderia],
					droppedRooms: [sacadaTaken],
					changes: 2,
				},
			},
			answer: () => json(unitDetail({ changes: 0 })),
		});
		await openUnit(handler);
		expect(screen.getByText("2 alterações")).toBeInTheDocument();

		await userEvent.click(
			screen.getByRole("button", { name: "Voltar à tipologia" }),
		);

		await waitFor(() => {
			expect(
				screen.queryByRole("button", { name: "Voltar à tipologia" }),
			).not.toBeInTheDocument();
		});
		expect(roomNames()).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"Adicionar cômodo",
		]);
		expect(
			screen.getByText("A unidade 903 voltou à tipologia Tipologia A."),
		).toBeInTheDocument();
		expect(writes).toEqual([
			{
				method: "POST",
				path: `/locations/${unit903.id}/typology/reset`,
				body: null,
			},
		]);
	});

	test("is not offered to a unit on its typology with no changes", async () => {
		const { handler } = locationApi();
		await openUnit(handler);

		expect(
			screen.getByRole("button", { name: "Trocar tipologia" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Voltar à tipologia" }),
		).not.toBeInTheDocument();
	});

	test("is not offered to a unit without a typology", async () => {
		const { handler } = locationApi();
		stubApi(signedIn, { api: handler });
		renderAt(`/projects/${OBRA.id}/locations/${unit904.id}?tab=local`);
		await screen.findByRole("heading", { level: 1, name: "904" });

		expect(
			screen.getByRole("button", { name: "Trocar tipologia" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Voltar à tipologia" }),
		).not.toBeInTheDocument();
	});

	test("toasts when it fails", async () => {
		const { handler } = locationApi({
			details: { [unit903.id]: { rooms: [sala, lavanderia], changes: 1 } },
			answer: () => problem(500, "INTERNAL_ERROR"),
		});
		await openUnit(handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Voltar à tipologia" }),
		);

		expect(
			await screen.findByText(
				"Não foi possível voltar a unidade 903 à tipologia. Confira sua conexão e tente de novo.",
			),
		).toBeInTheDocument();
	});
});
