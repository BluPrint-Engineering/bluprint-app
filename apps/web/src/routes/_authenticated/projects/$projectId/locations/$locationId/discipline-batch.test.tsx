import type {
	DisciplineBatch,
	LocationDetail,
	ProjectSummary,
} from "@bluprint/shared";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { subtreeDisciplinesQueryOptions } from "@/features/structure/api/disciplines";
import { nth } from "@/test/nth";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { batchApi } from "@/test/structureApi/batch";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogApi,
	catalogDiscipline,
	disciplinesApi,
} from "@/test/structureApi/disciplines";
import { writableApi } from "@/test/structureApi/writable";
import { setViewport } from "@/test/viewport";

const OBRA: ProjectSummary = { ...project(3), name: "Casa Moinhos" };

const user = userEvent.setup({ delay: null });

function serverFor({
	summary = OBRA,
	answer,
	secondTower = false,
}: {
	summary?: ProjectSummary;
	answer?: (body: DisciplineBatch, attempt: number) => Response | undefined;
	secondTower?: boolean;
} = {}) {
	const second = floor("2º andar", ["201", "202", "203"], ["Hall"]);
	const third = floor("3º andar", ["301"]);
	const ground = floor("Térreo");
	const towerA = tower("Torre A", [second, third, ground], ["Salão"]);
	const towerB = tower("Torre B", [floor("1º andar", ["101"])]);
	const structure = structureOf(secondTower ? [towerA, towerB] : [towerA], [
		"Garagem",
	]);
	const pintura = catalogDiscipline("Pintura");
	const gesso = catalogDiscipline("Gesso", { appliesEverywhere: false });
	const catalog = [...baseCatalog(), pintura, gesso];
	const idOf = (name: string) => {
		const found = catalog.find((each) => each.name === name);
		if (!found) throw new Error(`no discipline ${name}`);
		return found.id;
	};
	const listed = (applies: Record<string, boolean>) =>
		catalog
			.filter(({ type }) => type !== "general")
			.map(({ id, name }) => ({ id, name, applies: applies[name] ?? false }));
	const leaf = { Hidráulica: true, Elétrica: true, Pintura: true };
	const parent = { Hidráulica: true, Elétrica: true };
	const unit201 = nth(second.units, 0);
	const details: Record<string, Partial<LocationDetail>> = {
		[unit201.id]: {
			disciplines: listed({ Hidráulica: true, Elétrica: true, Gesso: true }),
		},
		[nth(second.units, 1).id]: { disciplines: listed(leaf) },
		[nth(second.units, 2).id]: { disciplines: listed(leaf) },
		[nth(second.commonAreas, 0).id]: { disciplines: listed(leaf) },
		[nth(third.units, 0).id]: { disciplines: listed(leaf) },
		[nth(towerA.commonAreas, 0).id]: { disciplines: listed(leaf) },
		[nth(structure.commonAreas, 0).id]: { disciplines: listed(leaf) },
		[second.id]: { disciplines: listed(parent) },
		[third.id]: { disciplines: listed(parent) },
		[ground.id]: { disciplines: listed(parent) },
		[towerA.id]: { disciplines: listed(parent) },
		[towerB.id]: { disciplines: listed(parent) },
	};
	const catalogServer = catalogApi(OBRA.id, structure, details, { catalog });
	const batches = batchApi(OBRA.id, structure, details, answer);
	const toggles = disciplinesApi(OBRA.id, details);
	const current = { summary };
	const handler: ApiHandler = combine(
		batches.handler,
		catalogServer.handler,
		toggles.handler,
		(url) =>
			url.pathname === `/api/projects/${OBRA.id}`
				? json(current.summary)
				: undefined,
		writableApi(OBRA, structure, { details }).handler,
	);
	return {
		handler,
		current,
		received: batches.received,
		toggled: toggles.writes,
		catalog,
		idOf,
		structure,
		second,
		third,
		ground,
		towerA,
		towerB,
		unit201,
		unit202: nth(second.units, 1),
		unit203: nth(second.units, 2),
		hall: nth(second.commonAreas, 0),
		salao: nth(towerA.commonAreas, 0),
		garagem: nth(structure.commonAreas, 0),
	};
}

type Server = ReturnType<typeof serverFor>;

function response(status: number, body: object) {
	return new Response(JSON.stringify(body), { status });
}

async function open(server: Server, locationId: string, title: string) {
	const stubbed = stubApi(signedIn, { api: server.handler });
	renderAt(`/projects/${OBRA.id}/locations/${locationId}`);
	await screen.findByRole("heading", { level: 1, name: title });
	await waitFor(() =>
		expect(
			screen.getByRole("button", {
				name: /^Aplicar (às unidades e áreas comuns|a outros locais)$/,
			}),
		).toBeEnabled(),
	);
	return stubbed;
}

const cardButton = () =>
	screen.getByRole("button", {
		name: /^Aplicar (às unidades e áreas comuns|a outros locais)$/,
	});
const dialog = () =>
	screen.getByRole("dialog", { name: "Disciplinas em lote" });
const hiddenDialog = () =>
	screen.getByRole("dialog", { name: "Disciplinas em lote", hidden: true });
const inside = () => within(dialog());
const applyButton = () =>
	inside().getByRole("button", { name: /^(Aplicar|Aplicando…)/ });
const box = (name: string) => inside().getByRole("checkbox", { name });
const mode = (name: "Locais" | "Um andar" | "Uma torre") =>
	inside().getByRole("radio", { name });
const select = (name: "Torre" | "Andar") =>
	inside().getByRole("combobox", { name });

async function toggle(...names: string[]) {
	for (const name of names) {
		await user.click(await inside().findByRole("checkbox", { name }));
	}
}

const disciplinesRead = () =>
	inside().findByRole("list", { name: "Disciplinas do lote" });

async function openFromCard() {
	await user.click(cardButton());
	await disciplinesRead();
	return dialog();
}

async function openFromMenu(menu: string) {
	await user.click(await screen.findByRole("button", { name: menu }));
	await user.click(
		await screen.findByRole("menuitem", { name: "Disciplinas em lote" }),
	);
	await disciplinesRead();
	return dialog();
}

const detailOf = (name: string) =>
	document.getElementById(box(name).getAttribute("aria-describedby") ?? "")
		?.textContent;

const checkedNames = () =>
	within(dialog())
		.getAllByRole("checkbox")
		.filter((each) => each.getAttribute("aria-checked") === "true")
		.map((each) => each.getAttribute("aria-labelledby"))
		.map((id) => document.getElementById(id ?? "")?.textContent);

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("how the batch opens", () => {
	test("from a unit, opens on Locais at its floor with it marked and the boxes as its list", async () => {
		const server = serverFor();
		await open(server, server.unit201.id, "201");

		await openFromCard();

		expect(mode("Locais")).toBeChecked();
		expect(select("Andar")).toHaveValue(server.second.id);
		expect(
			inside().queryByRole("combobox", { name: "Torre" }),
		).not.toBeInTheDocument();
		expect(checkedNames()).toEqual(["201", "Hidráulica", "Elétrica", "Gesso"]);
		expect(inside().getAllByRole("checkbox")).toHaveLength(4 + 4);
		expect(inside().queryByRole("checkbox", { name: "Geral" })).toBeNull();
		expect(inside().getByText("Marque os locais deste andar.")).toBeVisible();
		expect(
			inside().getByText("Geral vale em todo local e não entra na lista."),
		).toBeVisible();
		expect(applyButton()).toHaveTextContent("Aplicar a 1 local");
		expect(applyButton()).toBeDisabled();
	});

	test("from a common area of a floor, opens on Locais with it marked", async () => {
		const server = serverFor();
		await open(server, server.hall.id, "Hall");

		await openFromCard();

		expect(mode("Locais")).toBeChecked();
		expect(checkedNames()).toEqual([
			"Hall",
			"Hidráulica",
			"Elétrica",
			"Pintura",
		]);
	});

	test("from a floor, opens on Um andar at that floor with each box as its units and common areas have it", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");

		await openFromCard();

		expect(mode("Um andar")).toBeChecked();
		expect(select("Andar")).toHaveValue(server.second.id);
		expect(checkedNames()).toEqual(["Hidráulica", "Elétrica"]);
		expect(box("Pintura")).toBePartiallyChecked();
		expect(detailOf("Pintura")).toBe("Ligada em 3 de 4 locais.");
		expect(box("Gesso")).toBePartiallyChecked();
		expect(detailOf("Gesso")).toBe("Ligada em 1 de 4 locais.");
		expect(
			inside().getByText(
				"O lote muda as unidades e áreas comuns dali. A lista do próprio andar ou torre não muda.",
			),
		).toBeVisible();
		expect(applyButton()).toHaveTextContent("Aplicar a 4 locais");
	});

	test("from a tower, opens on Uma torre with the count of every floor and the tower's own areas", async () => {
		const server = serverFor();
		await open(server, server.towerA.id, "Torre A");

		await openFromCard();

		expect(mode("Uma torre")).toBeChecked();
		expect(checkedNames()).toEqual(["Hidráulica", "Elétrica"]);
		expect(detailOf("Pintura")).toBe("Ligada em 5 de 6 locais.");
		expect(applyButton()).toHaveTextContent("Aplicar a 6 locais");
	});

	test("from the project's Garagem, opens on Locais with the Garagem · este local row marked and unmarkable", async () => {
		const server = serverFor();
		await open(server, server.garagem.id, "Garagem");

		await openFromCard();

		expect(mode("Locais")).toBeChecked();
		expect(select("Andar")).toHaveValue(server.second.id);
		const first = inside().getAllByRole("checkbox")[0];
		expect(first).toBe(box("Garagem · este local"));
		expect(first).toBeChecked();
		expect(box("201")).not.toBeChecked();
		expect(applyButton()).toHaveTextContent("Aplicar a 1 local");

		await toggle("Garagem · este local");

		expect(applyButton()).toHaveTextContent(/^Aplicar$/);
		expect(applyButton()).toBeDisabled();
	});

	test("from a common area of a tower, shows its own row above the floor it opens on", async () => {
		const server = serverFor();
		await open(server, server.salao.id, "Salão");

		await openFromCard();

		expect(box("Salão · este local")).toBeChecked();
		expect(select("Andar")).toHaveValue(server.second.id);
	});
});

describe("choosing the tower and the floor", () => {
	test("offers a tower choice only when the project has more than one", async () => {
		const server = serverFor({ secondTower: true });
		await open(server, server.unit201.id, "201");
		await openFromCard();

		expect(select("Torre")).toHaveValue(server.towerA.id);

		await user.selectOptions(select("Torre"), server.towerB.id);

		expect(select("Andar")).toHaveValue(nth(server.towerB.floors, 0).id);
		expect(box("101")).not.toBeChecked();
		expect(applyButton()).toHaveTextContent(/^Aplicar$/);
		expect(applyButton()).toBeDisabled();
	});

	test("shows the empty sentence and turns the button off for a floor and a tower with nothing", async () => {
		const server = serverFor({ secondTower: true });
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await user.selectOptions(select("Andar"), server.ground.id);

		expect(
			inside().getByText("Este andar não tem unidade nem área comum."),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();

		await user.click(mode("Uma torre"));
		await user.selectOptions(select("Torre"), server.towerB.id);
		await user.click(mode("Um andar"));
		await user.selectOptions(select("Torre"), server.towerA.id);
		await user.selectOptions(select("Andar"), server.ground.id);
		await user.click(mode("Locais"));

		expect(
			inside().getByText("Este andar não tem unidade nem área comum."),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();
	});
});

const isSubtreeRead = (url: URL) =>
	url.pathname.endsWith("/subtree-disciplines");

async function createTinta() {
	await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
	const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
	await user.type(
		within(creating).getByRole("textbox", { name: "Nome" }),
		"Tinta",
	);
	await user.click(
		within(creating).getByRole("radio", { name: "Na obra toda" }),
	);
	await user.click(within(creating).getByRole("button", { name: "Criar" }));
	await screen.findByText("Disciplina Tinta criada.");
}

function expectReading() {
	expect(inside().getByRole("status")).toHaveTextContent(
		"Lendo as disciplinas dos locais…",
	);
	expect(inside().getByRole("button", { name: "Cancelar" })).toBeEnabled();
	expect(applyButton()).toBeDisabled();
}

async function createTintaWhileHeld(
	server: Server,
	locationId: string,
	title: string,
	isHeld: (url: URL) => boolean,
) {
	let release: () => void = () => {};
	let held: Promise<void> | undefined;
	const slow: ApiHandler = (url, init) => {
		const reply = server.handler(url, init);
		return held && isHeld(url) && reply ? held.then(() => reply) : reply;
	};
	stubApi(signedIn, { api: slow });
	renderAt(`/projects/${OBRA.id}/locations/${locationId}`);
	await screen.findByRole("heading", { level: 1, name: title });
	await waitFor(() => expect(cardButton()).toBeEnabled());
	await openFromCard();
	held = new Promise<void>((resolve) => {
		release = resolve;
	});

	await createTinta();

	await waitFor(expectReading);
	expect(screen.queryByRole("dialog", { name: "Nova disciplina" })).toBeNull();
	return release;
}

describe("what the batch shows, read from the server, after the ruling that it changes only what the person touched (ADR 0099)", () => {
	test("says it is reading and keeps Aplicar off until the units and common areas are read", async () => {
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		const server = serverFor();
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			return isSubtreeRead(url) && reply ? held.then(() => reply) : reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());

		await user.click(cardButton());

		expect(inside().getByRole("status")).toHaveTextContent(
			"Lendo as disciplinas dos locais…",
		);
		expect(inside().queryByRole("checkbox")).toBeNull();
		expect(applyButton()).toBeDisabled();
		release();
		expect(await disciplinesRead()).toBeVisible();
		expect(box("Pintura")).toBePartiallyChecked();
	});

	test("tells the read failed, reads again on Tentar de novo and puts the focus on the first box", async () => {
		const server = serverFor();
		let reads = 0;
		const failing: ApiHandler = (url, init) => {
			if (isSubtreeRead(url)) {
				reads += 1;
				if (reads <= 4) return Promise.reject(new TypeError("Failed to fetch"));
			}
			return server.handler(url, init);
		};
		stubApi(signedIn, { api: failing });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());

		expect(
			await inside().findByText(
				"Não deu para ler as disciplinas destes locais. Confira a conexão e tente de novo.",
			),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();

		await user.click(inside().getByRole("button", { name: "Tentar de novo" }));

		const list = await disciplinesRead();
		expect(box("Pintura")).toBePartiallyChecked();
		await waitFor(() =>
			expect(nth(within(list).getAllByRole("checkbox"), 0)).toHaveFocus(),
		);
	});

	test("rereads the boxes the person did not touch when the floor changes, and keeps the ones touched", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();
		await toggle("Gesso");

		await user.selectOptions(select("Andar"), server.third.id);

		expect(box("Pintura")).toBeChecked();
		expect(box("Gesso")).toBeChecked();
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 1 local.");
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.third.id },
				on: [server.idOf("Gesso")],
				off: [],
			},
		]);
	});
});

describe("what the batch reads again, and when (ADR 0099)", () => {
	test.each<["floor" | "Garagem", string]>([
		["floor", "the units and common areas of the floor"],
		["Garagem", "the Garagem's own list"],
	])(
		"on a %s, returns from creating a discipline saying it is reading until it reads %s again, then one tap turns the new one off everywhere",
		async (opened) => {
			const server = serverFor();
			const [locationId, title, target] =
				opened === "floor"
					? ([
							server.second.id,
							"2º andar",
							{ type: "floor", locationId: server.second.id },
						] as const)
					: ([
							server.garagem.id,
							"Garagem",
							{ type: "locations", locationIds: [server.garagem.id] },
						] as const);
			const release = await createTintaWhileHeld(
				server,
				locationId,
				title,
				(url) =>
					opened === "floor"
						? isSubtreeRead(url)
						: url.pathname ===
							`/api/projects/${OBRA.id}/locations/${locationId}`,
			);
			release();
			expect(await disciplinesRead()).toBeVisible();

			expect(box("Tinta")).toBeChecked();
			await toggle("Tinta");
			await user.click(applyButton());

			await screen.findByText(/^Disciplinas aplicadas a/);
			expect(server.received).toEqual([
				{ target, on: [], off: [server.idOf("Tinta")] },
			]);
		},
	);

	test("tells the read failed when it cannot read again after creating a discipline, and keeps Aplicar off until it can", async () => {
		const server = serverFor();
		let failing = false;
		const flaky: ApiHandler = (url, init) =>
			failing && isSubtreeRead(url)
				? Promise.reject(new TypeError("Failed to fetch"))
				: server.handler(url, init);
		stubApi(signedIn, { api: flaky });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		await toggle("Gesso");
		failing = true;

		await createTinta();

		expect(
			await screen.findByText(
				"Não deu para ler as disciplinas destes locais. Confira a conexão e tente de novo.",
			),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();
		failing = false;
		await user.click(inside().getByRole("button", { name: "Tentar de novo" }));
		expect(await disciplinesRead()).toBeVisible();
		expect(checkedNames()).toEqual([
			"Hidráulica",
			"Elétrica",
			"Gesso",
			"Tinta",
		]);
	});

	test("reads the tower only once a location other than the one it was opened from is marked", async () => {
		const server = serverFor();
		const reads: string[] = [];
		const counting: ApiHandler = (url, init) => {
			if (isSubtreeRead(url)) reads.push(url.pathname);
			return server.handler(url, init);
		};
		stubApi(signedIn, { api: counting });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();

		expect(checkedNames()).toEqual(["201", "Hidráulica", "Elétrica", "Gesso"]);
		expect(reads).toEqual([]);

		await toggle("202");

		expect(await disciplinesRead()).toBeVisible();
		expect(reads).toEqual([
			`/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`,
		]);
		expect(detailOf("Gesso")).toBe("Ligada em 1 de 2 locais.");
	});
});

describe("what the batch waits for after creating a discipline (ADR 0099)", () => {
	test.each<[string, boolean]>([
		["the unit alone", false],
		["the unit and 202", true],
	])(
		"tells the read failed when it cannot read %s again, and turns the new one off once read",
		async (_, withNeighbour) => {
			const server = serverFor();
			const ownRead = `/api/projects/${OBRA.id}/locations/${server.unit201.id}`;
			let failing = false;
			const flaky: ApiHandler = (url, init) =>
				failing && url.pathname === ownRead
					? Promise.reject(new TypeError("Failed to fetch"))
					: server.handler(url, init);
			stubApi(signedIn, { api: flaky });
			renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
			await screen.findByRole("heading", { level: 1, name: "201" });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await openFromCard();
			if (withNeighbour) await toggle("202");
			await disciplinesRead();
			failing = true;

			await createTinta();

			expect(
				await screen.findByText(
					"Não deu para ler as disciplinas destes locais. Confira a conexão e tente de novo.",
				),
			).toBeVisible();
			expect(applyButton()).toBeDisabled();
			failing = false;
			await user.click(
				inside().getByRole("button", { name: "Tentar de novo" }),
			);
			expect(await disciplinesRead()).toBeVisible();
			await toggle("Tinta");
			await user.click(applyButton());

			await screen.findByText(/^Disciplinas aplicadas a/);
			expect(server.received).toEqual([
				{
					target: {
						type: "locations",
						locationIds: [
							server.unit201.id,
							...(withNeighbour ? [server.unit202.id] : []),
						],
					},
					on: [],
					off: [server.idOf("Tinta")],
				},
			]);
		},
	);

	test("reads the tower again when a floor is chosen after a discipline was created on the unit alone", async () => {
		const server = serverFor();
		let release: () => void = () => {};
		let held: Promise<void> | undefined;
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			return held && isSubtreeRead(url) && reply
				? held.then(() => reply)
				: reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		await toggle("202");
		await waitFor(() =>
			expect(detailOf("Gesso")).toBe("Ligada em 1 de 2 locais."),
		);
		await toggle("202");
		await createTinta();
		await disciplinesRead();
		held = new Promise<void>((resolve) => {
			release = resolve;
		});

		await user.click(mode("Um andar"));

		expect(inside().getByRole("status")).toHaveTextContent(
			"Lendo as disciplinas dos locais…",
		);
		expect(applyButton()).toBeDisabled();
		release();
		expect(await disciplinesRead()).toBeVisible();
		expect(box("Tinta")).toBeChecked();
		await toggle("Tinta");
		await user.click(applyButton());

		await screen.findByText(/^Disciplinas aplicadas a/);
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [],
				off: [server.idOf("Tinta")],
			},
		]);
	});
});

describe("what the batch reads after a discipline is created (ADR 0099)", () => {
	test("drops a read of another tower that started before a discipline was created, so going back to it shows the new one everywhere", async () => {
		const server = serverFor({ secondTower: true });
		const towerARead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		let holding = true;
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			return holding && url.pathname === towerARead && reply
				? held.then(() => reply)
				: reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());
		await waitFor(expectReading);
		await user.selectOptions(select("Torre"), server.towerB.id);
		await disciplinesRead();
		await createTinta();
		await disciplinesRead();
		holding = false;

		await user.selectOptions(select("Torre"), server.towerA.id);
		release();

		expect(await disciplinesRead()).toBeVisible();
		await toggle("Tinta");
		expect(applyButton()).toBeEnabled();
		await user.click(applyButton());
		await screen.findByText(/^Disciplinas aplicadas a/);
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [],
				off: [server.idOf("Tinta")],
			},
		]);
	});
	test("reads the tower once after a discipline is created inside a floor batch", async () => {
		const server = serverFor();
		let created = false;
		let readsAfter = 0;
		const counting: ApiHandler = (url, init) => {
			if (init?.method === "POST" && url.pathname.endsWith("/disciplines")) {
				created = true;
			} else if (created && isSubtreeRead(url)) {
				readsAfter += 1;
			}
			return server.handler(url, init);
		};
		stubApi(signedIn, { api: counting });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();

		await createTinta();

		expect(await disciplinesRead()).toBeVisible();
		expect(box("Tinta")).toBeChecked();
		expect(readsAfter).toBe(1);
	});
});

describe("what the batch reads after the page creates a discipline (ADR 0099)", () => {
	test("drops a tower read still on its way from a closed batch when the page creates a discipline, so the batch opened again shows the new one everywhere", async () => {
		const server = serverFor();
		const towerRead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		let holding = true;
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			return holding && url.pathname === towerRead && reply
				? held.then(() => reply)
				: reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());
		await waitFor(expectReading);
		await user.click(inside().getByRole("button", { name: "Cancelar" }));
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).toBeNull(),
		);

		await user.click(screen.getByRole("button", { name: "Nova disciplina" }));
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Tinta",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Na obra toda" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));
		await screen.findByText("Disciplina Tinta criada.");
		holding = false;
		await user.click(cardButton());
		release();

		expect(await disciplinesRead()).toBeVisible();
		expect(box("Tinta")).toBeChecked();
		await toggle("Tinta");
		await user.click(applyButton());
		await screen.findByText(/^Disciplinas aplicadas a/);
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [],
				off: [server.idOf("Tinta")],
			},
		]);
	});
});

describe("what the batch shows after it closes with a tower read on its way (ADR 0099)", () => {
	test.each<[string, (server: Server) => Promise<void>]>([
		[
			"Hidráulica is turned off on the unit's page",
			async (server) => {
				await user.click(inside().getByRole("button", { name: "Cancelar" }));
				await waitFor(() =>
					expect(
						screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
					).toBeNull(),
				);
				await user.click(screen.getByRole("checkbox", { name: "Hidráulica" }));
				await waitFor(() => expect(server.toggled).toHaveLength(1));
			},
		],
		[
			"a batch reduced to the unit turns Hidráulica off",
			async () => {
				await toggle("202");
				await disciplinesRead();
				await toggle("Hidráulica");
				await user.click(applyButton());
				await screen.findByText("Disciplinas aplicadas a 1 local.");
			},
		],
	])(
		"shows Hidráulica as varying on the floor after %s, and one tap turns it back on",
		async (_, write) => {
			const server = serverFor();
			const towerRead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
			let release: () => void = () => {};
			const held = new Promise<void>((resolve) => {
				release = resolve;
			});
			let holding = false;
			const slow: ApiHandler = (url, init) => {
				const reply = server.handler(url, init);
				return holding && url.pathname === towerRead && reply
					? held.then(() => reply)
					: reply;
			};
			stubApi(signedIn, { api: slow });
			renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
			await screen.findByRole("heading", { level: 1, name: "201" });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await openFromCard();
			holding = true;
			await toggle("202");
			await waitFor(expectReading);

			await write(server);
			holding = false;
			await user.click(screen.getByRole("link", { name: "2º andar" }));
			await screen.findByRole("heading", { level: 1, name: "2º andar" });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await user.click(cardButton());
			release();

			expect(await disciplinesRead()).toBeVisible();
			expect(box("Hidráulica")).toBePartiallyChecked();
			expect(detailOf("Hidráulica")).toBe("Ligada em 3 de 4 locais.");
			await toggle("Hidráulica");
			await user.click(applyButton());
			await screen.findByText("Disciplinas aplicadas a 4 locais.");
			expect(server.received.at(-1)).toEqual({
				target: { type: "floor", locationId: server.second.id },
				on: [server.idOf("Hidráulica")],
				off: [],
			});
		},
	);
});

describe("what the batch reads after a unit's own discipline is saved (ADR 0099)", () => {
	test("reads the floor again when Hidráulica turned off on the unit's page is saved after the floor batch opened, and one tap turns it back on", async () => {
		const server = serverFor();
		const unitWrite = `/api/projects/${OBRA.id}/locations/${server.unit201.id}/disciplines/${server.idOf("Hidráulica")}`;
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		let asked = false;
		const slow: ApiHandler = (url, init) => {
			if (url.pathname !== unitWrite) return server.handler(url, init);
			asked = true;
			return held.then(() => server.handler(url, init) ?? json({}));
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await waitFor(() => expect(cardButton()).toBeEnabled());

		await user.click(screen.getByRole("checkbox", { name: "Hidráulica" }));
		await waitFor(() => expect(asked).toBe(true));
		await user.click(screen.getByRole("link", { name: "2º andar" }));
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		expect(box("Hidráulica")).toBeChecked();
		release();

		await waitFor(() => expect(box("Hidráulica")).toBePartiallyChecked());
		expect(detailOf("Hidráulica")).toBe("Ligada em 3 de 4 locais.");
		await toggle("Hidráulica");
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 4 locais.");
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [server.idOf("Hidráulica")],
				off: [],
			},
		]);
	});
});

const turnOffAt = (server: Server, locationId: string, name: string) =>
	server.handler(
		new URL(
			`/api/projects/${OBRA.id}/locations/${locationId}/disciplines/${server.idOf(name)}`,
			"http://localhost",
		),
		{ method: "PUT", body: JSON.stringify({ applies: false }) },
	);

async function removeUnit(name: string) {
	await user.click(
		await screen.findByRole("button", { name: `Ações da unidade ${name}` }),
	);
	await user.click(
		await screen.findByRole("menuitem", { name: "Remover unidade" }),
	);
	await screen.findByText(`Unidade ${name} excluída.`);
	await waitFor(() =>
		expect(
			screen.queryByRole("button", { name: `Ações da unidade ${name}` }),
		).toBeNull(),
	);
}

describe("what the batch reads after a removed unit is brought back (ADR 0099)", () => {
	test("waits for a new tower read and the floor's locations when Desfazer brings 203 back with Hidráulica off, and one tap turns it on there", async () => {
		const server = serverFor();
		await turnOffAt(server, server.unit203.id, "Hidráulica");
		const towerRead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
		const structurePath = `/api/projects/${OBRA.id}/structure`;
		let releaseUndo: () => void = () => {};
		let releaseTower: () => void = () => {};
		let releaseList: () => void = () => {};
		let undoHeld: Promise<void> | undefined;
		let towerHeld: Promise<void> | undefined;
		let listHeld: Promise<void> | undefined;
		let listAsked = false;
		const slow: ApiHandler = (url, init) => {
			if (
				undoHeld &&
				init?.method === "POST" &&
				url.pathname === structurePath
			) {
				return undoHeld.then(() => server.handler(url, init) ?? json({}));
			}
			const reply = server.handler(url, init);
			if (!reply) return reply;
			if (towerHeld && url.pathname === towerRead) {
				return towerHeld.then(() => reply);
			}
			if (!listHeld || url.pathname !== structurePath) return reply;
			listAsked = true;
			return listHeld.then(() => reply);
		};
		stubApi(signedIn, { api: slow });
		const { queryClient } = renderAt(
			`/projects/${OBRA.id}/locations/${server.second.id}`,
		);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await removeUnit("203");
		undoHeld = new Promise<void>((resolve) => {
			releaseUndo = resolve;
		});
		towerHeld = new Promise<void>((resolve) => {
			releaseTower = resolve;
		});

		await user.click(screen.getByRole("button", { name: "Desfazer" }));
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());
		await waitFor(expectReading);
		towerHeld = undefined;
		listHeld = new Promise<void>((resolve) => {
			releaseList = resolve;
		});
		releaseUndo();
		await waitFor(() => expect(listAsked).toBe(true));
		releaseTower();
		const towerKey = subtreeDisciplinesQueryOptions(
			OBRA.id,
			server.towerA.id,
		).queryKey;
		await waitFor(() =>
			expect(queryClient.getQueryState(towerKey)?.status).toBe("success"),
		);
		expectReading();
		releaseList();

		await waitFor(() => expect(box("Hidráulica")).toBePartiallyChecked());
		expect(detailOf("Hidráulica")).toBe("Ligada em 3 de 4 locais.");
		expect(detailOf("Pintura")).toBe("Ligada em 3 de 4 locais.");
		await toggle("Hidráulica");
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 4 locais.");
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [server.idOf("Hidráulica")],
				off: [],
			},
		]);
	});
});

describe("what the batch tells when the locations cannot be read again (ADR 0099)", () => {
	test("tells the read failed when the floor's locations cannot be read after Desfazer brings 203 back, and reads them again on Tentar de novo", async () => {
		const server = serverFor();
		await turnOffAt(server, server.unit203.id, "Hidráulica");
		const structurePath = `/api/projects/${OBRA.id}/structure`;
		let failing = false;
		const flaky: ApiHandler = (url, init) =>
			failing && url.pathname === structurePath && init?.method !== "POST"
				? Promise.reject(new TypeError("Failed to fetch"))
				: server.handler(url, init);
		stubApi(signedIn, { api: flaky });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await removeUnit("203");
		failing = true;

		await user.click(screen.getByRole("button", { name: "Desfazer" }));
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());

		expect(
			await inside().findByText(
				"Não deu para ler as disciplinas destes locais. Confira a conexão e tente de novo.",
			),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();
		failing = false;
		await user.click(inside().getByRole("button", { name: "Tentar de novo" }));

		expect(await disciplinesRead()).toBeVisible();
		expect(box("Hidráulica")).toBePartiallyChecked();
		expect(detailOf("Hidráulica")).toBe("Ligada em 3 de 4 locais.");
		await toggle("Hidráulica");
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 4 locais.");
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [server.idOf("Hidráulica")],
				off: [],
			},
		]);
	});
});

describe("what Aplicar waits for (ADR 0099)", () => {
	test("closes once the batch is saved without reading the tower again, refreshes the page, and the next batch reads it", async () => {
		const server = serverFor();
		const towerRead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		let holding = false;
		let towerReads = 0;
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			if (url.pathname !== towerRead || !reply) return reply;
			towerReads += 1;
			return holding ? held.then(() => reply) : reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await screen.findByText("3 de 4");
		await openFromCard();
		await toggle("202", "Hidráulica");
		holding = true;

		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 2 locais."),
		).toBeVisible();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).toBeNull(),
		);
		expect(await screen.findByText("2 de 4")).toBeInTheDocument();
		expect(towerReads).toBe(1);
		holding = false;
		release();
		await user.click(cardButton());
		await toggle("202");
		expect(await disciplinesRead()).toBeVisible();
		expect(box("Hidráulica")).toHaveAttribute("aria-checked", "false");
		expect(towerReads).toBe(2);
	});
});

describe("what the batch waits for when the connection drops after creating a discipline (ADR 0099)", () => {
	test.each<[string, boolean, boolean]>([
		["the unit alone", false, false],
		["the unit and 202", true, false],
		["the unit alone, closed and opened again", false, true],
		["the unit and 202, closed and opened again", true, true],
	])(
		"says it is reading %s until the unit is read again after the connection returns",
		async (_, withNeighbour, reopened) => {
			const server = serverFor();
			const ownRead = `/api/projects/${OBRA.id}/locations/${server.unit201.id}`;
			let release: () => void = () => {};
			let held: Promise<void> | undefined;
			let asked = false;
			const dropping: ApiHandler = (url, init) => {
				const reply = server.handler(url, init);
				if (init?.method === "POST" && url.pathname.endsWith("/disciplines")) {
					onlineManager.setOnline(false);
				}
				if (!held || url.pathname !== ownRead || !reply) return reply;
				asked = true;
				return held.then(() => reply);
			};
			stubApi(signedIn, { api: dropping });
			renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
			await screen.findByRole("heading", { level: 1, name: "201" });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await openFromCard();
			if (withNeighbour) await toggle("202");
			await disciplinesRead();

			await createTinta();

			await waitFor(expectReading);
			if (reopened) {
				await user.click(inside().getByRole("button", { name: "Cancelar" }));
				await waitFor(() =>
					expect(
						screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
					).toBeNull(),
				);
				await user.click(cardButton());
				if (withNeighbour) await toggle("202");
				await waitFor(expectReading);
			}
			held = new Promise<void>((resolve) => {
				release = resolve;
			});
			onlineManager.setOnline(true);
			await waitFor(() => expect(asked).toBe(true));
			expectReading();
			release();
			expect(await disciplinesRead()).toBeVisible();
			await toggle("Tinta");
			await user.click(applyButton());

			await screen.findByText(/^Disciplinas aplicadas a/);
			expect(server.received).toEqual([
				{
					target: {
						type: "locations",
						locationIds: [
							server.unit201.id,
							...(withNeighbour ? [server.unit202.id] : []),
						],
					},
					on: [],
					off: [server.idOf("Tinta")],
				},
			]);
		},
	);
});

describe("what the batch shows when a read stops for the connection after it started (ADR 0099)", () => {
	test.each<[string, "201" | "2º andar"]>([
		["the unit's own list", "201"],
		["the floor's units and common areas", "2º andar"],
	])(
		"returns from creating a discipline with Cancelar on while %s waits for the connection, and reads it once it is back",
		async (_, title) => {
			const server = serverFor();
			const onUnit = title === "201";
			const locationId = onUnit ? server.unit201.id : server.second.id;
			const stops = (url: URL) =>
				onUnit
					? url.pathname === `/api/projects/${OBRA.id}/locations/${locationId}`
					: isSubtreeRead(url);
			let armed = false;
			const dropping: ApiHandler = (url, init) => {
				if (armed && stops(url)) {
					return new Promise<Response>((_resolve, reject) => {
						setTimeout(() => {
							onlineManager.setOnline(false);
							reject(new TypeError("Failed to fetch"));
						}, 0);
					});
				}
				const reply = server.handler(url, init);
				if (init?.method === "POST" && url.pathname.endsWith("/disciplines")) {
					armed = true;
				}
				return reply;
			};
			stubApi(signedIn, { api: dropping });
			renderAt(`/projects/${OBRA.id}/locations/${locationId}`);
			await screen.findByRole("heading", { level: 1, name: title });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await openFromCard();

			await createTinta();

			await waitFor(() => expect(onlineManager.isOnline()).toBe(false));
			await waitFor(expectReading);
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).toBeNull();
			armed = false;
			onlineManager.setOnline(true);
			expect(await disciplinesRead()).toBeVisible();
			await toggle("Tinta");
			await user.click(applyButton());

			await screen.findByText(/^Disciplinas aplicadas a/);
			expect(server.received).toEqual([
				{
					target: onUnit
						? { type: "locations", locationIds: [locationId] }
						: { type: "floor", locationId },
					on: [],
					off: [server.idOf("Tinta")],
				},
			]);
		},
	);
});

describe("where the batch is offered", () => {
	test("offers the item in the menu of a floor and a tower, never in the menu of a row", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");

		await user.click(
			await screen.findByRole("button", { name: "Ações da unidade 201" }),
		);
		await screen.findByRole("menuitem", { name: "Renomear" });
		expect(
			screen.queryByRole("menuitem", { name: "Disciplinas em lote" }),
		).not.toBeInTheDocument();
		await user.keyboard("{Escape}");

		await user.click(screen.getByRole("button", { name: "Ações do andar" }));
		expect(
			await screen.findByRole("menuitem", { name: "Disciplinas em lote" }),
		).toBeVisible();
	});

	test("offers nothing in a delivered project", async () => {
		const server = serverFor({ summary: { ...OBRA, status: "delivered" } });
		stubApi(signedIn, { api: server.handler });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await screen.findByText("Hidráulica · ligada");

		expect(
			screen.queryByRole("button", {
				name: "Aplicar às unidades e áreas comuns",
			}),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Ações do andar" }),
		).not.toBeInTheDocument();
	});
});

describe("what the batch sends", () => {
	test("sends a floor with only the disciplines the person touched, and tells the number the server answered", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await toggle("Hidráulica", "Pintura", "Pintura");
		server.second.units.push({
			id: "0190b000-0000-7000-8000-00000000f204",
			name: "204",
			typology: null,
			changes: 0,
		});
		expect(applyButton()).toHaveTextContent("Aplicar a 4 locais");
		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 5 locais."),
		).toBeVisible();
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [],
				off: [server.idOf("Hidráulica"), server.idOf("Pintura")],
			},
		]);
		expect(
			screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
		).not.toBeInTheDocument();
	});

	test("sends a tower", async () => {
		const server = serverFor();
		await open(server, server.towerA.id, "Torre A");
		await openFromCard();

		await toggle("Gesso");
		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 6 locais."),
		).toBeVisible();
		expect(server.received).toEqual([
			{
				target: { type: "tower", locationId: server.towerA.id },
				on: [server.idOf("Gesso")],
				off: [],
			},
		]);
	});

	test("sends the chosen locations in the order of the floor and refreshes the page it was opened from", async () => {
		const server = serverFor();
		await open(server, server.unit201.id, "201");
		await screen.findByText("3 de 4");
		await openFromCard();

		await toggle("202", "Hidráulica");
		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");
		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 2 locais."),
		).toBeVisible();
		expect(server.received).toEqual([
			{
				target: {
					type: "locations",
					locationIds: [server.unit201.id, server.unit202.id],
				},
				on: [],
				off: [server.idOf("Hidráulica")],
			},
		]);
		expect(await screen.findByText("2 de 4")).toBeInTheDocument();
		expect(
			screen.getByRole("checkbox", { name: "Hidráulica" }),
		).not.toBeChecked();
	});

	test("sends the Garagem as a chosen location together with the floor's", async () => {
		const server = serverFor();
		await open(server, server.garagem.id, "Garagem");
		await openFromCard();

		await toggle("Hall", "Gesso");
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 2 locais.");

		expect(server.received).toHaveLength(1);
		expect(nth(server.received, 0).target).toEqual({
			type: "locations",
			locationIds: [server.garagem.id, server.hall.id],
		});
	});

	test("names only the discipline the person touched when another person creates one meanwhile", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await toggle("Pintura");
		server.catalog.push(catalogDiscipline("Gesso cartonado"));
		focusManager.setFocused(false);
		focusManager.setFocused(true);
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 4 locais.");

		expect(nth(server.received, 0)).toEqual({
			target: { type: "floor", locationId: server.second.id },
			on: [server.idOf("Pintura")],
			off: [],
		});
	});

	test("sends once when Aplicar is tapped twice, showing Aplicando…", async () => {
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		const server = serverFor();
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			if (init?.method !== "POST" || !reply) return reply;
			return held.then(() => reply);
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		await toggle("Hidráulica");

		await user.dblClick(applyButton());

		expect(applyButton()).toHaveTextContent("Aplicando…");
		expect(applyButton()).toBeDisabled();
		release();
		await screen.findByText("Disciplinas aplicadas a 4 locais.");
		expect(server.received).toHaveLength(1);
	});
});

describe("what the batch refuses", () => {
	test("tells that nothing changed, reloads the structure and keeps the surviving locations marked when one is gone", async () => {
		const server = serverFor();
		await open(server, server.unit201.id, "201");
		await openFromCard();
		await toggle("202", "203", "Hidráulica");
		expect(applyButton()).toHaveTextContent("Aplicar a 3 locais");

		server.second.units.splice(1, 1);
		await user.click(applyButton());

		const alert = await inside().findByRole("alert");
		expect(alert).toHaveTextContent("Nada mudou");
		expect(alert).toHaveTextContent(
			"Um dos locais marcados não existe mais. Confira a lista e aplique de novo.",
		);
		await waitFor(() =>
			expect(inside().queryByRole("checkbox", { name: "202" })).toBeNull(),
		);
		expect(box("201")).toBeChecked();
		expect(box("203")).toBeChecked();
		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");
		expect(applyButton()).toBeEnabled();
	});

	test("drops the este local row and keeps the floor's marked when the area it was opened from is gone", async () => {
		const server = serverFor();
		await open(server, server.garagem.id, "Garagem");
		await openFromCard();
		await toggle("Hall", "Gesso");
		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");

		server.structure.commonAreas.splice(0, 1);
		await user.click(applyButton());

		expect(await inside().findByRole("alert")).toHaveTextContent(
			"Um dos locais marcados não existe mais. Confira a lista e aplique de novo.",
		);
		await waitFor(() =>
			expect(
				inside().queryByRole("checkbox", { name: "Garagem · este local" }),
			).toBeNull(),
		);
		expect(box("Hall")).toBeChecked();
		expect(applyButton()).toHaveTextContent("Aplicar a 1 local");

		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 1 local.");
		expect(nth(server.received, 1).target).toEqual({
			type: "locations",
			locationIds: [server.hall.id],
		});
	});

	test("tells to check the connection and stays as it was when there is no answer", async () => {
		const server = serverFor();
		let lost = false;
		const lossy: ApiHandler = (url, init) => {
			if (init?.method === "POST" && !lost) {
				lost = true;
				return Promise.reject(new TypeError("Failed to fetch"));
			}
			return server.handler(url, init);
		};
		stubApi(signedIn, { api: lossy });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		await toggle("202", "Pintura");

		await user.click(applyButton());

		const alert = await inside().findByRole("alert");
		expect(alert).toHaveTextContent("Nada mudou");
		expect(alert).toHaveTextContent("Confira a conexão e tente de novo.");
		expect(checkedNames()).toEqual([
			"201",
			"202",
			"Hidráulica",
			"Elétrica",
			"Pintura",
		]);
		expect(applyButton()).toBeEnabled();

		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 2 locais."),
		).toBeVisible();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).not.toBeInTheDocument(),
		);
	});

	test("tells nothing for a delivered project and closes with the page", async () => {
		const server: Server = serverFor({
			answer: () => {
				server.current.summary = { ...OBRA, status: "delivered" };
				return response(409, {
					type: "about:blank",
					title: "Conflict",
					status: 409,
					code: "PROJECT_DELIVERED",
				});
			},
		});
		await open(server, server.second.id, "2º andar");
		await openFromCard();
		await toggle("Hidráulica");

		await user.click(applyButton());

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).not.toBeInTheDocument(),
		);
	});
});

describe("creating a discipline from inside the batch", () => {
	test("comes back with the target and the boxes as they were and the new one marked", async () => {
		const server = serverFor();
		await open(server, server.unit201.id, "201");
		await openFromCard();
		await toggle("202", "Hidráulica");

		await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Tinta",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Só onde for ligada" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));

		expect(await screen.findByText("Disciplina Tinta criada.")).toBeVisible();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).not.toBeInTheDocument(),
		);
		expect(mode("Locais")).toBeChecked();
		expect(checkedNames()).toEqual(["201", "202", "Elétrica", "Tinta"]);
		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");
		await waitFor(() =>
			expect(
				inside().getByRole("button", { name: "Nova disciplina" }),
			).toHaveFocus(),
		);

		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 2 locais.");
		expect(nth(server.received, 0)).toEqual({
			target: {
				type: "locations",
				locationIds: [server.unit201.id, server.unit202.id],
			},
			on: [server.idOf("Tinta")],
			off: [server.idOf("Hidráulica")],
		});
	});

	test("comes back without losing anything when the creation is cancelled", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();
		await user.click(mode("Um andar"));
		await toggle("Pintura");

		await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
		await user.click(
			within(screen.getByRole("dialog", { name: "Nova disciplina" })).getByRole(
				"button",
				{ name: "Cancelar" },
			),
		);

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).not.toBeInTheDocument(),
		);
		expect(
			within(hiddenDialog()).getByRole("radio", { name: "Um andar" }),
		).toBeChecked();
		expect(checkedNames()).toEqual(["Hidráulica", "Elétrica", "Pintura"]);
		await waitFor(() =>
			expect(
				inside().getByRole("button", { name: "Nova disciplina" }),
			).toHaveFocus(),
		);
		expect(server.received).toEqual([]);
	});

	test("returns focus to Nova disciplina of the batch when the creation is closed with Esc", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
		await screen.findByRole("dialog", { name: "Nova disciplina" });
		await user.keyboard("{Escape}");

		await waitFor(() =>
			expect(
				inside().getByRole("button", { name: "Nova disciplina" }),
			).toHaveFocus(),
		);
		expect(dialog()).toBeVisible();
	});

	test("replaces Nova disciplina with the limit sentence when the project has ten extras", async () => {
		const server = serverFor();
		for (let index = 0; index < 8; index += 1) {
			server.catalog.push(catalogDiscipline(`Extra ${index}`));
		}
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		expect(
			inside().getByText("Esta obra já tem 10 disciplinas extras, o máximo."),
		).toBeVisible();
		expect(
			inside().queryByRole("button", { name: "Nova disciplina" }),
		).not.toBeInTheDocument();
	});

	test("returns focus to the new discipline's box when creating it reaches the limit", async () => {
		const server = serverFor();
		for (let index = 0; index < 7; index += 1) {
			server.catalog.push(catalogDiscipline(`Extra ${index}`));
		}
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Tinta",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Na obra toda" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).not.toBeInTheDocument(),
		);
		expect(
			inside().getByText("Esta obra já tem 10 disciplinas extras, o máximo."),
		).toBeVisible();
		await waitFor(() => expect(box("Tinta")).toHaveFocus());
		expect(box("Tinta")).toBeChecked();
	});

	test.each<[string, number, () => HTMLElement]>([
		[
			"Nova disciplina",
			0,
			() => inside().getByRole("button", { name: "Nova disciplina" }),
		],
		[
			"the new discipline's box when it reaches the limit",
			7,
			() => box("Tinta"),
		],
	])(
		"keeps the focus in the batch while it reads after a discipline is created, then gives it to %s",
		async (_, extras, target) => {
			const server = serverFor();
			for (let index = 0; index < extras; index += 1) {
				server.catalog.push(catalogDiscipline(`Extra ${index}`));
			}
			const release = await createTintaWhileHeld(
				server,
				server.second.id,
				"2º andar",
				isSubtreeRead,
			);

			await waitFor(() => expect(inside().getByRole("status")).toHaveFocus());
			release();
			await disciplinesRead();
			await waitFor(() => expect(target()).toHaveFocus());
		},
	);
});

describe("the focus after the batch closes", () => {
	const ENTRIES = [
		["the floor's card button", "floor", "card"],
		["the floor's menu item", "floor", "menu"],
		["the tower's card button", "tower", "card"],
		["the tower's menu item", "tower", "menu"],
		["the unit's card button", "unit", "card"],
		["the common area's card button", "area", "card"],
	] as const;

	test.each(ENTRIES)(
		"returns to %s on Cancelar, Esc and a successful apply",
		async (_label, page, entry) => {
			const server = serverFor();
			const target = {
				floor: {
					id: server.second.id,
					title: "2º andar",
					menu: "Ações do andar",
				},
				tower: {
					id: server.towerA.id,
					title: "Torre A",
					menu: "Ações da torre",
				},
				unit: { id: server.unit201.id, title: "201", menu: "" },
				area: { id: server.hall.id, title: "Hall", menu: "" },
			}[page];
			await open(server, target.id, target.title);
			const opener = () =>
				entry === "card"
					? cardButton()
					: screen.getByRole("button", { name: target.menu });
			const reopen = () =>
				entry === "card" ? openFromCard() : openFromMenu(target.menu);

			await reopen();
			await user.click(
				within(dialog()).getByRole("button", { name: "Cancelar" }),
			);
			await waitFor(() => expect(opener()).toHaveFocus());

			await reopen();
			await user.keyboard("{Escape}");
			await waitFor(() => expect(opener()).toHaveFocus());

			await reopen();
			await toggle("Hidráulica");
			await user.click(applyButton());
			await screen.findByText(/^Disciplinas aplicadas a \d+ (local|locais)\.$/);
			await waitFor(() => expect(opener()).toHaveFocus());
		},
		30_000,
	);
});

describe("on a phone", () => {
	test("opens the same batch as a drawer", async () => {
		setViewport("phone");
		const server = serverFor();
		await open(server, server.second.id, "2º andar");

		await openFromCard();

		expect(mode("Um andar")).toBeChecked();
		expect(applyButton()).toHaveTextContent("Aplicar a 4 locais");
	});
});
