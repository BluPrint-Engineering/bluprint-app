import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";

describe("route not found", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("shows Página não encontrada for an address that does not exist (X1)", async () => {
		stubApi(signedIn);

		renderAt("/nao-existe/de-jeito-nenhum");

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Página não encontrada",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"O endereço pode estar errado ou a página mudou de lugar.",
			),
		).toBeInTheDocument();
	});

	test("leads back to the project list", async () => {
		stubApi(signedIn);

		const { router } = renderAt("/nao-existe");
		await userEvent.click(
			await screen.findByRole("link", { name: "Voltar para obras" }),
		);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/projects");
		});
	});

	test("sends a signed-out visitor to the login, not to the not-found page", async () => {
		stubApi(null);

		const { router } = renderAt("/nao-existe");

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/login");
		});
		expect(router.state.location.search).toEqual({ redirect: "/nao-existe" });
	});
});
