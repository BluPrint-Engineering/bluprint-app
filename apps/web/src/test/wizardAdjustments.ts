import { screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import type { WizardDraft } from "@/features/structure/StructureWizard/draft/wizardDraftFormat";
import type { ApiHandler } from "@/test/renderApp";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogApi,
	catalogDiscipline,
} from "@/test/structureApi/disciplines";
import {
	checkHall,
	describeTower,
	OBRA,
	open,
	seedDraft,
	user,
	wizardApi,
} from "@/test/structureWizard";

export const CATALOG = [...baseCatalog(), catalogDiscipline("Pintura")];

export function idOf(name: string) {
	const found = CATALOG.find((discipline) => discipline.name === name);
	if (!found) throw new Error(`no discipline ${name}`);
	return found.id;
}

function recorded(inner: ApiHandler) {
	const requests: string[] = [];
	const handler: ApiHandler = (url, init) => {
		requests.push(`${init?.method ?? "GET"} ${url.pathname}`);
		return inner(url, init);
	};
	return { handler, requests };
}

export function openWizard() {
	const api = wizardApi();
	const catalog = recorded(
		combine(
			catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
			api.handler,
		),
	);
	open(catalog.handler);
	return { ...api, requests: catalog.requests };
}

const batch = () => screen.getByRole("dialog", { name: "Disciplinas em lote" });

export const inBatch = () => within(batch());

export const batchGone = () =>
	waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
		).not.toBeInTheDocument(),
	);

const adjustButton = () =>
	screen.findByRole("button", { name: "Ajustar disciplinas" });

export async function openBatch() {
	await screen.findByText("Pintura");
	await user.click(await adjustButton());
	await screen.findByRole("dialog", { name: "Disciplinas em lote" });
}

export async function applyOnFloor(floor: string, ...uncheck: string[]) {
	await openBatch();
	await user.selectOptions(
		inBatch().getByRole("combobox", { name: "Andar" }),
		floor,
	);
	for (const name of uncheck) {
		await user.click(inBatch().getByRole("checkbox", { name }));
	}
	await user.click(inBatch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
}

export async function applyOnTower(...uncheck: string[]) {
	await openBatch();
	await user.click(inBatch().getByRole("radio", { name: "Uma torre" }));
	for (const name of uncheck) {
		await user.click(inBatch().getByRole("checkbox", { name }));
	}
	await user.click(inBatch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
}

export async function describeTwoFloors() {
	await describeTower("2", "01, 02");
	await checkHall();
}

type Sent = ReturnType<typeof wizardApi>["sent"];

export const disciplinesOf = (sent: Sent, name: string) =>
	sent[0]?.locations.find((location) => location.name === name)?.disciplines;

export function seedTower(
	change: (draft: WizardDraft) => void = () => undefined,
) {
	return seedDraft((draft) => {
		const tower = draft.towers[0];
		const range = tower?.ranges[0];
		if (!tower || !range) throw new Error("missing tower");
		range.first = "1";
		range.last = "2";
		range.finals = "01, 02";
		tower.hall = true;
		change(draft);
		return draft;
	});
}

export const unitAt = (draft: WizardDraft, floor: number, final: number) =>
	`tower:${draft.towers[0]?.key}:floor:${floor}:unit:${final}`;

export function resetStorageAndGlobals() {
	localStorage.clear();
	vi.unstubAllGlobals();
}
