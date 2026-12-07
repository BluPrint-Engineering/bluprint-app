import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { readStructureDraft, writeStructureDraft } from "@/features/structure";
import type { WizardDraft } from "@/features/structure/StructureWizard/draft/wizardDraftFormat";
import type { ApiHandler } from "@/test/renderApp";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { catalogApi } from "@/test/structureApi/disciplines";
import {
	createButton,
	OBRA,
	open,
	toStepOnPhone,
	user,
	WIZARD_PATH,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";
import {
	CATALOG,
	disciplinesOf,
	idOf,
	resetStorageAndGlobals,
	seedTower,
	unitAt,
} from "@/test/wizardAdjustments";

function paintingOffAt101(draft: WizardDraft) {
	draft.adjustments = [
		{
			key: "adjustment-1",
			target: { kind: "marked" },
			addresses: [unitAt(draft, 1, 1)],
			on: [],
			off: [idOf("Pintura")],
		},
	];
}

const ATTEMPT_ID = "01900000-0000-7000-8000-000000000001";

function seedUncertainAttempt(key: string) {
	const stored = readStructureDraft(key);
	if (!stored) throw new Error("missing draft");
	writeStructureDraft(key, {
		...stored,
		attempt: { ids: { first: ATTEMPT_ID }, firstLocationId: ATTEMPT_ID },
	});
}

const CATALOG_FAILURE =
	"Não foi possível carregar as disciplinas. Confira sua conexão e tente de novo.";

function failingCatalog() {
	const state = { failing: true };
	const handler: ApiHandler = (url, init) => {
		if (url.pathname !== `/api/projects/${OBRA.id}/disciplines`) {
			return undefined;
		}
		return state.failing
			? new Response(null, { status: 500 })
			: catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler(
					url,
					init,
				);
	};
	return { state, handler };
}

afterEach(resetStorageAndGlobals);

test("with the disciplines unloaded and an adjustment in the draft, creating stops and asks to retry", async () => {
	const catalog = failingCatalog();
	const api = wizardApi();
	seedTower(paintingOffAt101);
	open(combine(catalog.handler, api.handler));
	await user.click(await createButton());
	const alert = await screen.findAllByText(CATALOG_FAILURE);
	expect(alert.length).toBeGreaterThan(1);
	expect(api.sent).toHaveLength(0);
	catalog.state.failing = false;
	await user.click(
		screen.getAllByRole("button", { name: "Tentar de novo" })[0] as HTMLElement,
	);
	await screen.findByText("Pintura");
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(disciplinesOf(api.sent, "101")).toEqual([
		{ disciplineId: idOf("Pintura"), applies: false },
	]);
});

test("with the disciplines unloaded and no adjustment, creating still works", async () => {
	const api = wizardApi();
	seedTower();
	open(combine(failingCatalog().handler, api.handler));
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
});

test("on a phone, creating without the disciplines and with an adjustment takes the person to the Disciplinas step", async () => {
	setViewport("phone");
	const api = wizardApi();
	seedTower(paintingOffAt101);
	open(combine(failingCatalog().handler, api.handler), WIZARD_PATH);
	await toStepOnPhone("Prévia");
	await user.click(await createButton());
	expect(
		await screen.findByRole("heading", { level: 2, name: "Disciplinas" }),
	).toBeInTheDocument();
	expect(api.sent).toHaveLength(0);
});

test("retrying a creation that was never made, with the disciplines unloaded and an adjustment in the draft, sends nothing and asks to retry", async () => {
	const lookup = { offline: true };
	const api = wizardApi({
		lookup: (served) =>
			lookup.offline ? Promise.reject(new TypeError("offline")) : served(),
	});
	seedUncertainAttempt(seedTower(paintingOffAt101));
	open(combine(failingCatalog().handler, api.handler));
	const uncertain = (
		await screen.findByText("Não foi possível confirmar")
	).closest<HTMLElement>('[role="alert"]');
	if (!uncertain) throw new Error("missing uncertain alert");
	lookup.offline = false;
	await user.click(
		within(uncertain).getByRole("button", { name: "Tentar de novo" }),
	);
	await waitFor(() =>
		expect(screen.getByRole("textbox", { name: "Último andar" })).toBeEnabled(),
	);
	expect(screen.queryByText("Não foi possível confirmar")).toBeNull();
	expect((await screen.findAllByText(CATALOG_FAILURE)).length).toBeGreaterThan(
		1,
	);
	expect(api.sent).toHaveLength(0);
});

test("on a phone, the held create shows the disciplines failure above the bar's buttons and creates once they load", async () => {
	setViewport("phone");
	const catalog = failingCatalog();
	const api = wizardApi();
	seedTower(paintingOffAt101);
	open(combine(catalog.handler, api.handler), WIZARD_PATH);
	await toStepOnPhone("Prévia");
	await user.click(await createButton());
	await screen.findByRole("heading", { level: 2, name: "Disciplinas" });
	await toStepOnPhone("Prévia");
	const failure = await screen.findByText(CATALOG_FAILURE);
	const back = screen.getByRole("button", { name: "Voltar" });
	expect(
		back.compareDocumentPosition(failure) & Node.DOCUMENT_POSITION_PRECEDING,
	).toBeTruthy();
	catalog.state.failing = false;
	await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
	await waitFor(() =>
		expect(screen.queryByText(CATALOG_FAILURE)).not.toBeInTheDocument(),
	);
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(disciplinesOf(api.sent, "101")).toEqual([
		{ disciplineId: idOf("Pintura"), applies: false },
	]);
});
