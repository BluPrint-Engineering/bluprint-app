import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { build, obra, pathOf, pick } from "@/test/locationRemove";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { writableApi } from "@/test/structureApi/writable";

afterEach(resetStubsAndToasts);

describe("giving a common area's place back", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("gives a removed common area's place back to the obra's reservation", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 5 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		await pick("Ações da área comum Hall", "Remover área comum");

		expect(
			await screen.findByText(
				"Área comum Hall excluída. A área comum volta para a reserva da obra.",
			),
		).toBeVisible();
		await waitFor(() => expect(api.state.units.remaining).toBe(6));
	});
});
