import type {
	DisciplineBatch,
	LocationDetail,
	ProjectSummary,
} from "@bluprint/shared";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { expect, vi } from "vitest";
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

export const OBRA: ProjectSummary = { ...project(3), name: "Casa Moinhos" };

export const user = userEvent.setup({ delay: null });

export function serverFor({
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

export type Server = ReturnType<typeof serverFor>;

export async function open(server: Server, locationId: string, title: string) {
	const stubbed = stubApi(signedIn, { api: server.handler });
	renderAt(`/projects/${OBRA.id}/locations/${locationId}?tab=local`);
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

export const cardButton = () =>
	screen.getByRole("button", {
		name: /^Aplicar (às unidades e áreas comuns|a outros locais)$/,
	});

export const dialog = () =>
	screen.getByRole("dialog", { name: "Disciplinas em lote" });

export const inside = () => within(dialog());

export const applyButton = () =>
	inside().getByRole("button", { name: /^(Aplicar|Aplicando…)/ });

export const box = (name: string) => inside().getByRole("checkbox", { name });

export const mode = (name: "Locais" | "Um andar" | "Uma torre") =>
	inside().getByRole("radio", { name });

export const select = (name: "Torre" | "Andar") =>
	inside().getByRole("combobox", { name });

export async function toggle(...names: string[]) {
	for (const name of names) {
		await user.click(await inside().findByRole("checkbox", { name }));
	}
}

export const disciplinesRead = () =>
	inside().findByRole("list", { name: "Disciplinas do lote" });

export async function openFromCard() {
	await user.click(cardButton());
	await disciplinesRead();
	return dialog();
}

export const detailOf = (name: string) =>
	document.getElementById(box(name).getAttribute("aria-describedby") ?? "")
		?.textContent;

export const checkedNames = () =>
	within(dialog())
		.getAllByRole("checkbox")
		.filter((each) => each.getAttribute("aria-checked") === "true")
		.map((each) => each.getAttribute("aria-labelledby"))
		.map((id) => document.getElementById(id ?? "")?.textContent);

export const isSubtreeRead = (url: URL) =>
	url.pathname.endsWith("/subtree-disciplines");

export async function createTinta() {
	await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
	const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
	await user.type(
		within(creating).getByRole("textbox", { name: "Nome" }),
		"Tinta",
	);
	await user.click(
		within(creating).getByRole("radio", {
			name: "Em todas as unidades e áreas comuns",
		}),
	);
	await user.click(within(creating).getByRole("button", { name: "Criar" }));
	await screen.findByText("Disciplina Tinta criada.");
}

export function expectReading() {
	expect(inside().getByRole("status")).toHaveTextContent(
		"Lendo as disciplinas dos locais…",
	);
	expect(inside().getByRole("button", { name: "Cancelar" })).toBeEnabled();
	expect(applyButton()).toBeDisabled();
}

export async function createTintaWhileHeld(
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
	renderAt(`/projects/${OBRA.id}/locations/${locationId}?tab=local`);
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

export const turnOffAt = (server: Server, locationId: string, name: string) =>
	server.handler(
		new URL(
			`/api/projects/${OBRA.id}/locations/${locationId}/disciplines/${server.idOf(name)}`,
			"http://localhost",
		),
		{ method: "PUT", body: JSON.stringify({ applies: false }) },
	);

export async function removeUnit(name: string) {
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

export function resetBatchState() {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
}
