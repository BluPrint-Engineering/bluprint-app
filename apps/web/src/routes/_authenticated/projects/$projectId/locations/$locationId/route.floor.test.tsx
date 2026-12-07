import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	api,
	basement,
	LOCKED,
	ninth,
	OBRA,
	pathOf,
	sectionOf,
	several,
	single,
	towerA,
} from "@/test/locationPage";
import { nth } from "@/test/nth";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";

describe("floor page", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("lists the units and the common areas, each opening its location (F1)", async () => {
		stubApi(signedIn, { api: api(several) });

		const { router } = renderAt(pathOf(ninth.id));

		expect(
			await screen.findByRole("heading", { level: 1, name: "9º andar" }),
		).toBeInTheDocument();
		expect(
			screen.getByText("Andar · Torre A · 4 unidades"),
		).toBeInTheDocument();
		const units = sectionOf("Unidades");
		expect(
			within(units)
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual([
			"901Sem tipologia",
			"902Sem tipologia",
			"903Sem tipologia",
			"904Sem tipologia",
		]);
		expect(
			within(sectionOf("Áreas comuns do andar"))
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual(["Hall"]);

		await userEvent.click(within(units).getByRole("link", { name: /^902/ }));
		await waitFor(() => {
			expect(router.state.location.pathname).toBe(
				pathOf(nth(ninth.units, 1).id),
			);
		});
	});

	test("goes back to the tower", async () => {
		stubApi(signedIn, { api: api(several) });

		const { router } = renderAt(pathOf(ninth.id));
		await userEvent.click(await screen.findByRole("link", { name: "Torre A" }));

		await waitFor(() => {
			expect(router.state.location.pathname).toBe(pathOf(towerA.id));
		});
	});

	test("says a floor without units has none, and still lists its common areas", async () => {
		stubApi(signedIn, { api: api(several, { ...OBRA, status: "delivered" }) });

		renderAt(pathOf(basement.id));

		expect(
			await screen.findByText("Nenhuma unidade neste andar."),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { level: 2, name: "Áreas comuns do andar" }),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Garagem" })).toBeInTheDocument();
	});

	test("drops the tower from the back link and the context line when the project has one tower", async () => {
		stubApi(signedIn, { api: api(single) });

		const { router } = renderAt(pathOf(ninth.id));

		expect(await screen.findByText("Andar · 4 unidades")).toBeInTheDocument();
		expect(screen.queryByText(/Torre A/)).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("link", { name: "Casa Moinhos" }));
		await waitFor(() => {
			expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
		});
	});

	test("shows the lock line on a delivered project (T6)", async () => {
		stubApi(signedIn, {
			api: api(several, { ...OBRA, status: "delivered" }),
		});

		renderAt(pathOf(ninth.id));

		expect(await screen.findByText(LOCKED)).toBeInTheDocument();
	});
});
