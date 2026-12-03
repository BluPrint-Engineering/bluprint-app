import type { AnyRouter } from "@tanstack/react-router";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { expect, vi } from "vitest";
import { structureDraftKey } from "@/features/structure";
import type { WizardDraft } from "@/features/structure/StructureWizard/wizardDraft";
import { signedIn } from "@/test/renderApp";
import {
	catalogApi,
	catalogDiscipline,
	combine,
	emptyStructure,
} from "@/test/structureApi";
import {
	OBRA,
	open,
	seedDraft,
	toStepOnPhone,
	WIZARD_PATH,
	wizardApi,
} from "@/test/structureWizard";

export const VIEWPORTS = ["phone", "desktop"] as const;

const CATALOG = [
	catalogDiscipline("Geral", { type: "general" }),
	catalogDiscipline("Hidráulica", { type: "base" }),
	catalogDiscipline("Elétrica", { type: "base" }),
	catalogDiscipline("Pintura"),
];

export function idOf(name: string) {
	const found = CATALOG.find((discipline) => discipline.name === name);
	if (!found) throw new Error(`no discipline ${name}`);
	return found.id;
}

export const TWO_TOWERS: WizardDraft = {
	towers: [
		{
			key: "tower-a",
			name: "Torre A",
			ranges: [
				{
					key: "range-a",
					first: "2",
					last: "3",
					finals: "01, 02",
					noUnits: false,
				},
			],
			ground: true,
			hall: true,
			entranceTypology: null,
			hallTypology: "type-hall",
		},
		{
			key: "tower-b",
			name: "Torre B",
			ranges: [
				{
					key: "range-b",
					first: "2",
					last: "3",
					finals: "01, 02",
					noUnits: false,
				},
			],
			ground: true,
			hall: false,
			entranceTypology: null,
			hallTypology: null,
		},
	],
	numbering: "digits",
	projectAreas: [{ key: "garage", name: "Garagem", typology: null }],
	towerAreas: [{ key: "party", name: "Salão de festas", typology: null }],
	floorAreas: [],
	typologies: [
		{
			key: "type-a",
			name: "Tipologia A",
			rooms: ["Sala", "Cozinha", "Quarto"],
			locationType: "unit",
		},
		{
			key: "type-hall",
			name: "Hall padrão",
			rooms: ["Circulação"],
			locationType: "common_area",
		},
	],
	rules: [
		{
			key: "rule-a",
			towers: ["tower-a"],
			finals: "all",
			fromFloor: null,
			toFloor: null,
			typology: "type-a",
		},
	],
	disciplines: [],
	adjustments: [],
};

export const A_201 = "tower:tower-a:floor:2:unit:1";

export function seeded(draft: WizardDraft = TWO_TOWERS) {
	seedDraft(() => structuredClone(draft));
}

export function checkApi(api = wizardApi()) {
	return {
		...api,
		handler: combine(
			catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
			api.handler,
		),
	};
}

export function openWizard(path = WIZARD_PATH) {
	const api = checkApi();
	return { ...api, ...open(api.handler, path) };
}

export const savedDraft = () =>
	localStorage.getItem(structureDraftKey(signedIn.user.id, OBRA.id));

export const cell = (name: string) => screen.findByRole("button", { name });

export function checkPanel() {
	return (
		screen.queryByRole("dialog") ??
		screen.getByRole("complementary", { name: "Conferência" })
	);
}

export function noCheckShown() {
	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	expect(
		screen.queryByRole("complementary", { name: "Conferência" }),
	).not.toBeInTheDocument();
}

export function rowsOf(panel: HTMLElement) {
	return Object.fromEntries(
		within(panel)
			.getAllByRole("term")
			.map((term) => {
				const value = term.parentElement?.querySelector("dd");
				const items = value ? within(value).queryAllByRole("listitem") : [];
				return [
					term.textContent,
					items.length > 0
						? items.map((item) => item.textContent)
						: value?.textContent,
				];
			}),
	);
}

export function sentWrites(fetchMock: ReturnType<typeof open>["fetchMock"]) {
	return fetchMock.mock.calls.filter(
		([, init]) => (init?.method ?? "GET") !== "GET",
	);
}

export async function toPreview(viewport: (typeof VIEWPORTS)[number]) {
	if (viewport === "phone") await toStepOnPhone("Prévia");
}

export async function rendered(router: AnyRouter) {
	await waitFor(() => expect(router.state.status).toBe("idle"));
}

export function fakeWindowScroll(top: number) {
	const at = { left: 0, top };
	vi.spyOn(window, "scrollX", "get").mockImplementation(() => at.left);
	vi.spyOn(window, "scrollY", "get").mockImplementation(() => at.top);
	vi.spyOn(window, "scrollTo").mockImplementation(
		(options?: ScrollToOptions | number, y?: number) => {
			if (typeof options === "number") {
				at.left = options;
				at.top = y ?? at.top;
			} else {
				at.left = options?.left ?? at.left;
				at.top = options?.top ?? at.top;
			}
		},
	);
	return () => at.top;
}

export function resetAfterCheck() {
	localStorage.clear();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	toast.dismiss();
	window.history.replaceState(null, "", "/");
}
