import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	api,
	emptyTower,
	LOCKED,
	ninth,
	OBRA,
	pathOf,
	rowStartingWith,
	sectionOf,
	several,
	towerA,
	twelfth,
} from "@/test/locationPage";
import { nth } from "@/test/nth";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import { setViewport } from "@/test/viewport";

describe("tower page", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		onlineManager.setOnline(true);
	});

	test("reads as the façade, one floor per row with the highest first (T1)", async () => {
		stubApi(signedIn, { api: api(several) });

		renderAt(pathOf(towerA.id));

		expect(
			await screen.findByRole("heading", { level: 1, name: "Torre A" }),
		).toBeInTheDocument();
		const rows = within(
			await screen.findByRole("list", { name: "Fachada da Torre A" }),
		).getAllByRole("listitem");
		expect(rows.map((row) => row.firstElementChild?.textContent)).toEqual([
			"Cobertura",
			"12º",
			"9º",
			"Térreo",
			"Subsolo",
		]);
		expect(rows[2]).toHaveTextContent("9º901902903904Hall");
		expect(screen.getByRole("link", { name: "9º andar" })).toHaveTextContent(
			"9º",
		);
	});

	test("aligns every row on the widest floor's columns", async () => {
		stubApi(signedIn, { api: api(several) });

		renderAt(pathOf(towerA.id));

		const facade = await screen.findByRole("list", {
			name: "Fachada da Torre A",
		});
		expect(facade.style.getPropertyValue("--columns")).toBe("4");
		const rows = within(facade).getAllByRole("listitem");
		expect(within(nth(rows, 0)).getAllByRole("link")).toHaveLength(2);
		expect(within(nth(rows, 1)).getAllByRole("link")).toHaveLength(5);
	});

	test("puts the common areas of a floor on their own line below its units", async () => {
		stubApi(signedIn, { api: api(several) });

		renderAt(pathOf(towerA.id));

		const facade = await screen.findByRole("list", {
			name: "Fachada da Torre A",
		});
		const row = rowStartingWith(facade, "12º");
		const areas = within(row).getByRole("link", { name: "Hall" })
			.parentElement as HTMLElement;
		const units = within(row).getByRole("link", { name: "Unidade 1201" })
			.parentElement as HTMLElement;
		expect(units).not.toBe(row);
		expect(areas.parentElement).toBe(row);
		expect(units.parentElement).toBe(row);
		expect(within(units).getAllByRole("link")).toHaveLength(2);
		expect(within(areas).getAllByRole("link")).toHaveLength(2);
		expect(
			units.compareDocumentPosition(areas) & Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
		const spread = within(rowStartingWith(facade, "Térreo")).getByRole("link", {
			name: "Hall de entrada",
		}).parentElement;
		expect(within(spread as HTMLElement).getAllByRole("link")).toHaveLength(2);
	});

	test("lists the tower's own common areas beside the façade, and opens a unit from it", async () => {
		stubApi(signedIn, { api: api(several) });

		const { router } = renderAt(pathOf(towerA.id));
		await screen.findByRole("list", { name: "Fachada da Torre A" });

		expect(
			within(sectionOf("Áreas comuns da torre"))
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual(["Salão de festas"]);

		await userEvent.click(screen.getByRole("link", { name: "Unidade 903" }));
		await waitFor(() => {
			expect(router.state.location.pathname).toBe(
				pathOf(nth(ninth.units, 2).id),
			);
		});
	});

	test("opens a floor from its label", async () => {
		stubApi(signedIn, { api: api(several) });

		const { router } = renderAt(pathOf(towerA.id));
		await userEvent.click(
			await screen.findByRole("link", { name: "12º andar" }),
		);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe(pathOf(twelfth.id));
		});
	});

	test("shows the band with the project to go back to and the tower's counts", async () => {
		stubApi(signedIn, { api: api(several) });

		const { router } = renderAt(pathOf(towerA.id));

		expect(
			await screen.findByText("Torre · 5 andares · 7 unidades"),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("link", { name: "Casa Moinhos" }));
		await waitFor(() => {
			expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
		});
	});

	test("says the tower has no floors yet, keeping its common areas (T3)", async () => {
		stubApi(signedIn, { api: api(several) });

		renderAt(pathOf(emptyTower.id));

		expect(
			await screen.findByRole("heading", {
				name: "A Torre C ainda não tem andares",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Adicione os andares e as unidades de uma vez, com a numeração pronta.",
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Adicionar andares" }),
		).toHaveAttribute(
			"href",
			`/projects/${OBRA.id}/structure/new?tower=${emptyTower.id}`,
		);
		expect(
			screen.getByRole("link", { name: "Churrasqueira" }),
		).toBeInTheDocument();
		expect(
			screen.getByText("Torre · 0 andares · 0 unidades"),
		).toBeInTheDocument();
	});

	test("puts Adicionar andares beside the page menu on the desktop (T1)", async () => {
		stubApi(signedIn, { api: api(several) });

		renderAt(pathOf(towerA.id));

		expect(
			await screen.findByRole("link", { name: "Adicionar andares" }),
		).toHaveAttribute(
			"href",
			`/projects/${OBRA.id}/structure/new?tower=${towerA.id}`,
		);
	});

	test("keeps Adicionar andares in the page menu alone on the phone (T1)", async () => {
		stubApi(signedIn, { api: api(several) });
		setViewport("phone");

		renderAt(pathOf(towerA.id));

		await screen.findByRole("button", { name: "Ações da torre" });
		expect(
			screen.queryByRole("link", { name: "Adicionar andares" }),
		).not.toBeInTheDocument();
	});

	test("offers no way to add floors to a delivered tower (T6)", async () => {
		stubApi(signedIn, {
			api: api(several, { ...OBRA, status: "delivered" }),
		});

		renderAt(pathOf(towerA.id));

		await screen.findByText(LOCKED);
		expect(
			screen.queryByRole("link", { name: "Adicionar andares" }),
		).not.toBeInTheDocument();
	});

	test("offers no way to add floors to a delivered tower without floors (T3)", async () => {
		stubApi(signedIn, {
			api: api(several, { ...OBRA, status: "delivered" }),
		});

		renderAt(pathOf(emptyTower.id));

		await screen.findByRole("heading", {
			name: "A Torre C ainda não tem andares",
		});
		expect(
			screen.getByText(
				"Os andares aparecem aqui quando alguém da equipe adicionar.",
			),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("link", { name: "Adicionar andares" }),
		).not.toBeInTheDocument();
	});

	test("keeps the band and shows the façade with a lock line on a delivered project (T6)", async () => {
		stubApi(signedIn, {
			api: api(several, { ...OBRA, status: "delivered" }),
		});

		renderAt(pathOf(towerA.id));

		expect(await screen.findByText(LOCKED)).toBeInTheDocument();
		expect(
			await screen.findByRole("list", { name: "Fachada da Torre A" }),
		).toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).queryByRole("button", {
				name: (name) => !name.startsWith("Ajuda:"),
			}),
		).not.toBeInTheDocument();
	});

	test("keeps the band's frame while the structure loads", async () => {
		stubApi(signedIn, {
			api: combine(
				(url) =>
					url.pathname.endsWith("/structure")
						? new Promise(() => {})
						: undefined,
				api(several),
			),
		});

		renderAt(pathOf(towerA.id));

		expect(
			await screen.findByRole("status", { name: "Carregando local" }),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Obras" })).toBeInTheDocument();
		expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
	});

	test("explains a failed load with the back link only, and retries on demand (T4)", async () => {
		let failing = true;
		const serve = api(several);
		stubApi(signedIn, {
			api: (url) =>
				failing && url.pathname.includes("/locations/")
					? json({}, 500)
					: serve(url),
		});

		renderAt(pathOf(towerA.id));

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Não foi possível carregar o local");
		expect(alert).toHaveTextContent("Confira sua conexão e tente de novo.");
		expect(screen.getByRole("link", { name: "Obras" })).toBeInTheDocument();
		expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();

		failing = false;
		await userEvent.click(
			within(alert).getByRole("button", { name: "Tentar de novo" }),
		);

		expect(
			await screen.findByRole("heading", { level: 1, name: "Torre A" }),
		).toBeInTheDocument();
	});

	test("waits for the connection when the signal drops, then loads on its own", async () => {
		const serve = api(several);
		let dropSignal: () => void = () => {};
		let first = true;
		stubApi(signedIn, {
			api: (url) => {
				if (!url.pathname.includes("/locations/")) return serve(url);
				if (!first) return serve(url);
				first = false;
				return new Promise<Response>((_, reject) => {
					dropSignal = () => reject(new TypeError("Failed to fetch"));
				});
			},
		});

		renderAt(pathOf(towerA.id));
		await screen.findByRole("status", { name: "Carregando local" });

		act(() => {
			onlineManager.setOnline(false);
			dropSignal();
		});

		expect(await screen.findByText("Sem conexão.")).toBeInTheDocument();

		act(() => onlineManager.setOnline(true));

		expect(
			await screen.findByRole("heading", { level: 1, name: "Torre A" }),
		).toBeInTheDocument();
	});
});
