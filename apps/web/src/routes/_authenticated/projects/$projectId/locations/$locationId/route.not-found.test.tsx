import { LOCATION_NOT_FOUND, PROJECT_NOT_FOUND } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api, OBRA, pathOf, several, towerA } from "@/test/locationPage";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";

describe("location not found (T5)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("shows Local não encontrado, not the generic page, and leads back to the project", async () => {
		stubApi(signedIn, {
			api: combine(
				(url) =>
					url.pathname.includes("/locations/")
						? problem(404, LOCATION_NOT_FOUND)
						: undefined,
				api(several),
			),
		});

		const { router } = renderAt(pathOf("0190b000-0000-7000-8000-999999999999"));

		expect(
			await screen.findByRole("heading", { name: "Local não encontrado" }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Ele foi excluído ou arquivado, ou você não tem acesso a esta obra.",
			),
		).toBeInTheDocument();

		await userEvent.click(
			screen.getByRole("link", { name: "Voltar para a obra" }),
		);
		await waitFor(() => {
			expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
		});
	});

	test("shows it too when the project is not visible, without telling which", async () => {
		stubApi(signedIn, {
			api: (url) =>
				url.pathname.startsWith("/api/projects/")
					? problem(404, PROJECT_NOT_FOUND)
					: undefined,
		});

		renderAt(pathOf("0190b000-0000-7000-8000-999999999999"));

		expect(
			await screen.findByRole("heading", { name: "Local não encontrado" }),
		).toBeInTheDocument();
	});

	test("shows it for a location id that is not a UUID, without asking the API", async () => {
		const { fetchMock } = stubApi(signedIn, { api: api(several) });

		renderAt(pathOf("not-a-uuid"));

		expect(
			await screen.findByRole("heading", { name: "Local não encontrado" }),
		).toBeInTheDocument();
		expect(
			fetchMock.mock.calls.filter(([input]) =>
				String(input).includes("/locations/"),
			),
		).toHaveLength(0);
	});

	test("shows Obra não encontrada for a project id that is not a UUID", async () => {
		stubApi(signedIn);

		renderAt(`/projects/not-a-uuid/locations/${towerA.id}`);

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Obra não encontrada",
			}),
		).toBeInTheDocument();
	});

	test("sends a signed-out visitor to the login", async () => {
		stubApi(null);

		const { router } = renderAt(pathOf(towerA.id));

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/login");
		});
		expect(router.state.location.search).toEqual({
			redirect: pathOf(towerA.id),
		});
	});
});
