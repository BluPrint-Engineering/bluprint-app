import type { ListedPlan } from "@bluprint/shared";
import {
	defaultScheduler,
	focusManager,
	notifyManager,
	onlineManager,
} from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { planFile, planImageLink } from "@/test/planImageLink";
import { project } from "@/test/projectsApi";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogDiscipline,
} from "@/test/structureApi/disciplines";
import { nextId } from "@/test/structureApi/ids";

const [general, plumbing, electric] = (() => {
	const base = baseCatalog();
	return [nth(base, 0), nth(base, 1), nth(base, 2)] as const;
})();
const painting = catalogDiscipline("Pintura");
const pool = { ...catalogDiscipline("Piscina"), hasOwnPlan: true };
const catalog = [general, plumbing, electric, painting, pool];
const unit = nth(ninth.units, 0);
const hall = nth(ninth.commonAreas, 0);

function plan(
	name: string,
	disciplineId: string,
	pendingPins: number,
): ListedPlan {
	return {
		id: nextId(),
		locationId: unit.id,
		disciplineId,
		...planFile(),
		width: 1600,
		height: 1131,
		name,
		uploadedBy: "ana-ribeiro",
		uploadedAt: "2026-12-14T17:30:00Z",
		supersededAt: null,
		pendingPins,
	};
}

function open(
	path: string,
	{
		items = [],
		status = "active",
		disciplines = () => json({ items: catalog }),
		plans = () => json({ items }),
	}: {
		items?: ListedPlan[];
		status?: "active" | "delivered";
		disciplines?: () => Promise<Response>;
		plans?: () => Promise<Response>;
	} = {},
) {
	const details = {
		[unit.id]: {
			disciplines: catalog
				.slice(1)
				.map(({ id, name }) => ({ id, name, applies: id !== pool.id })),
		},
	};
	stubApi(signedIn, {
		api: combine(
			(url) => {
				if (url.pathname === `/api/projects/${OBRA.id}/disciplines`)
					return disciplines();
				if (url.pathname.endsWith("/plans")) return plans();
			},
			api(
				several,
				{ ...OBRA, ...project(3, "admin", status), name: OBRA.name },
				details,
			),
		),
	});
	return renderAt(path);
}

const tab = (name: "Planta" | "Local") => screen.findByRole("radio", { name });

describe("#482: plans at a location", () => {
	it.each([
		["unit", unit],
		["common area", hall],
	] as const)(
		"opens a %s on Planta, then exposes the original Local contents",
		async (_kind, { id }) => {
			const { router } = open(pathOf(id));
			expect(await tab("Planta")).toBeChecked();
			const empty = await screen.findByRole("heading", {
				name: "Nenhuma planta neste local",
			});
			const state = empty.closest('[role="status"]');
			if (!(state instanceof HTMLElement))
				throw new Error("Empty-state region is missing");
			const entry = within(state).getByRole("link", { name: "Subir planta" });
			expect(entry).toHaveAttribute(
				"href",
				`/projects/${OBRA.id}/plans/new?location=${id}`,
			);
			await userEvent.click(await tab("Local"));
			expect(
				await screen.findByRole("heading", { name: "Disciplinas" }),
			).toBeVisible();
			expect(router.state.location.search).toMatchObject({ tab: "local" });
		},
	);

	it("opens the floor on Local with its units, but lets the reader open Planta", async () => {
		open(pathOf(ninth.id));
		expect(await tab("Local")).toBeChecked();
		expect(await screen.findByRole("link", { name: /^901/ })).toBeVisible();
		await userEvent.click(await tab("Planta"));
		expect(
			await screen.findByRole("heading", {
				name: "Nenhuma planta neste local",
			}),
		).toBeVisible();
	});

	it("selects current plans by chip, keeps their counts, and links only eligible missing plans to upload", async () => {
		const current = plan("Planta baixa 901", general.id, 7);
		const previous = {
			...plan("Planta baixa original", general.id, 3),
			supersededAt: "2026-12-15T17:30:00Z",
		};
		const water = plan("Hidráulica 901", plumbing.id, 1);
		const { router } = open(
			`${pathOf(unit.id)}?from=${ninth.id}&plan=${previous.id}`,
			{ items: [current, previous, water] },
		);
		const active = await screen.findByRole("img", {
			name: "Planta: Planta baixa 901",
		});
		expect(active).toHaveAttribute("src", current.imageUrl);
		expect(
			screen.getByRole("button", { name: "Geral 7 pendentes", pressed: true }),
		).toBeVisible();
		expect(
			screen.queryByRole("button", { name: "Geral 3 pendentes" }),
		).not.toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Hidráulica 1 pendente" }),
		);
		expect(
			await screen.findByRole("img", { name: "Planta: Hidráulica 901" }),
		).toHaveAttribute("src", water.imageUrl);
		await waitFor(() =>
			expect(router.state.location.search).toMatchObject({
				plan: water.id,
				from: ninth.id,
			}),
		);
		const missing = screen.getByRole("link", {
			name: "Subir planta: Elétrica",
		});
		expect(missing).toHaveAttribute(
			"href",
			`/projects/${OBRA.id}/plans/new?location=${unit.id}&discipline=${electric.id}`,
		);
		expect(
			screen.queryByRole("link", { name: "Subir planta: Pintura" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("link", { name: "Subir planta: Piscina" }),
		).not.toBeInTheDocument();
	});

	it("draws the plan when only the discipline catalog fails, without chips", async () => {
		const current = plan("Planta baixa 901", general.id, 2);
		let catalogReads = 0;
		open(pathOf(unit.id), {
			items: [current],
			disciplines: () => {
				catalogReads += 1;
				return problem(500, "INTERNAL_ERROR");
			},
		});
		expect(
			await screen.findByRole("img", { name: "Planta: Planta baixa 901" }),
		).toHaveAttribute("src", current.imageUrl);
		await waitFor(() => expect(catalogReads).toBe(4));
		expect(
			screen.getByRole("img", { name: "Planta: Planta baixa 901" }),
		).toBeVisible();
		expect(
			screen.queryByText("Não foi possível carregar as plantas"),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("group", { name: "Plantas do local" }),
		).not.toBeInTheDocument();
	});

	it("keeps plans readable and hides every upload entry when the project is delivered", async () => {
		const current = plan("Planta baixa 901", general.id, 0);
		open(pathOf(unit.id), { items: [current], status: "delivered" });
		expect(
			await screen.findByRole("img", { name: "Planta: Planta baixa 901" }),
		).toBeVisible();
		expect(
			screen.queryByRole("link", { name: /Subir planta/ }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Ações da unidade" }),
		).not.toBeInTheDocument();
	});
});

describe("#622: a plan image that does not open", () => {
	const name = "Planta: Planta baixa 901";
	const failure = "Não foi possível abrir a imagem da planta";

	afterEach(() => {
		onlineManager.setOnline(true);
		focusManager.setFocused(undefined);
		notifyManager.setScheduler(defaultScheduler);
	});

	function openCounting(
		listed: () => ListedPlan,
		answered: () => Promise<void> = () => Promise.resolve(),
	) {
		const reads = { count: 0 };
		open(pathOf(unit.id), {
			plans: async () => {
				reads.count += 1;
				await answered();
				return json({ items: [listed()] });
			},
		});
		return reads;
	}

	async function nextDrawing(previous: HTMLElement) {
		return waitFor(() => {
			const drawing = screen.getByRole("img", { name });
			expect(drawing).not.toBe(previous);
			return drawing;
		});
	}

	it("reads the plans again and opens the image from the link read", async () => {
		const current = plan("Planta baixa 901", general.id, 0);
		let listed = current;
		const reads = openCounting(() => listed);
		const first = await screen.findByRole("img", { name });
		expect(first).toHaveAttribute("src", current.imageUrl);
		const before = reads.count;

		listed = {
			...current,
			imageUrl: planImageLink(current.fileId, "20261214T180000Z"),
		};
		fireEvent.error(first);

		expect(await nextDrawing(first)).toHaveAttribute("src", listed.imageUrl);
		expect(reads.count).toBe(before + 1);
		expect(screen.queryByText(failure)).not.toBeInTheDocument();
	});

	it("opens the image from the link read even while the screen has not heard of that read yet", async () => {
		const current = plan("Planta baixa 901", general.id, 0);
		let listed = current;
		openCounting(() => listed);
		const first = await screen.findByRole("img", { name });
		notifyManager.setScheduler((notify) => setTimeout(notify, 200));

		listed = {
			...current,
			imageUrl: planImageLink(current.fileId, "20261214T180000Z"),
		};
		fireEvent.error(first);

		expect(await nextDrawing(first)).toHaveAttribute("src", listed.imageUrl);
	});

	it("reads the plans again while a read paused for the connection waits, and opens the image from the link read", async () => {
		const current = plan("Planta baixa 901", general.id, 0);
		let listed = current;
		const { queryClient } = open(pathOf(unit.id), {
			plans: () => json({ items: [listed] }),
		});
		const first = await screen.findByRole("img", { name });
		onlineManager.setOnline(false);
		focusManager.setFocused(true);
		await waitFor(() =>
			expect(
				queryClient.getQueryCache().find({ queryKey: ["plans"], exact: false })
					?.state.fetchStatus,
			).toBe("paused"),
		);

		listed = {
			...current,
			imageUrl: planImageLink(current.fileId, "20261214T180000Z"),
		};
		fireEvent.error(first);

		expect(await nextDrawing(first)).toHaveAttribute("src", listed.imageUrl);
		expect(screen.queryByText(failure)).not.toBeInTheDocument();
	});

	it("shows the failure once the retried image fails too, and Tentar de novo reads the plans before it tries the image once more", async () => {
		const current = plan("Planta baixa 901", general.id, 0);
		let listed = current;
		let answered = () => Promise.resolve();
		const reads = openCounting(
			() => listed,
			() => answered(),
		);
		const first = await screen.findByRole("img", { name });
		const before = reads.count;

		fireEvent.error(first);
		const retried = await nextDrawing(first);
		expect(retried).toHaveAttribute("src", current.imageUrl);
		expect(reads.count).toBe(before + 1);
		fireEvent.error(retried);

		expect(await screen.findByText(failure)).toBeVisible();
		expect(reads.count).toBe(before + 1);
		let answer = () => {};
		answered = () => new Promise((resolve) => (answer = resolve));
		listed = {
			...current,
			imageUrl: planImageLink(current.fileId, "20261214T180000Z"),
		};
		await userEvent.click(
			screen.getByRole("button", { name: "Tentar de novo" }),
		);

		await waitFor(() => expect(reads.count).toBe(before + 2));
		expect(screen.queryByRole("img", { name })).not.toBeInTheDocument();
		expect(
			screen.getByRole("status", { name: "Carregando a planta" }),
		).toBeVisible();
		answer();
		const again = await screen.findByRole("img", { name });
		expect(again).toHaveAttribute("src", listed.imageUrl);
		fireEvent.error(again);
		expect(await screen.findByText(failure)).toBeVisible();
		expect(reads.count).toBe(before + 2);
	});

	it("reads the plans again for a failure after the image opened", async () => {
		const current = plan("Planta baixa 901", general.id, 0);
		const reads = openCounting(() => current);
		const first = await screen.findByRole("img", { name });
		const before = reads.count;
		fireEvent.error(first);
		const retried = await nextDrawing(first);

		fireEvent.load(retried);
		fireEvent.error(retried);

		await nextDrawing(retried);
		expect(reads.count).toBe(before + 2);
		expect(screen.queryByText(failure)).not.toBeInTheDocument();
	});
});
