import type {
	CreateStructure,
	ProjectSummary,
	ProjectUnitsBalance,
	Structure,
	StructureFloor,
	StructureTower,
} from "@bluprint/shared";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
	readStructureDraft,
	STRUCTURE_DRAFT_VERSION,
	structureDraftKey,
	writeStructureDraft,
} from "@/features/structure";
import {
	storeWizardDraft,
	type WizardDraft,
} from "@/features/structure/StructureWizard/draft/wizardDraftFormat";
import { initialDraft } from "@/features/structure/StructureWizard/draft/wizardDraftStart";
import { nth } from "@/test/nth";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import {
	emptyStructure,
	floor,
	structureOf,
	tower,
} from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { structureApi } from "@/test/structureApi/structure";
import { typologiesApi, typologyOf } from "@/test/structureApi/typologies";
import { writableApi } from "@/test/structureApi/writable";

export const user = userEvent.setup({ delay: null });

export const OBRA = { ...project(7), name: "Casa Moinhos" };
export const WIZARD_PATH = `/projects/${OBRA.id}/structure/new`;
export const LOCKED =
	"A obra foi entregue: a estrutura não pode mais ser alterada.";

export function balance(
	remaining: number,
	reserved = 150,
): ProjectUnitsBalance {
	return { reserved, used: reserved - remaining, remaining };
}

export function wizardApi(
	options: {
		summary?: ProjectSummary;
		structure?: Structure;
		units?: ProjectUnitsBalance;
		unitsResponse?: () => Promise<Response> | Response;
		createAndLoseResponse?: boolean;
		lookup?: (served: () => Promise<Response>) => Promise<Response> | Response;
		create?: (
			body: CreateStructure,
			attempt: number,
		) => Promise<Response> | Response;
	} = {},
) {
	let summary = options.summary ?? OBRA;
	let structure = options.structure ?? emptyStructure;
	const sent: CreateStructure[] = [];
	const created: CreateStructure[] = [];
	const unitsReads: number[] = [];
	let units = options.units ?? balance(150);
	const handler: ApiHandler = combine(
		(url, init) => {
			if (
				options.lookup &&
				url.pathname.startsWith(`/api/projects/${summary.id}/locations/`) &&
				(init?.method ?? "GET") === "GET"
			)
				return options.lookup(async () => {
					const answered = await structureApi(summary.id, structure)(url, init);
					if (!answered) throw new Error("the lookup was not served");
					return answered;
				});
			if (url.pathname === "/api/organization/units") {
				return json({
					contracted: 500,
					reserved: 300,
					free: 200,
					reclaimable: 0,
				});
			}
			if (url.pathname === `/api/projects/${summary.id}`) return json(summary);
			if (
				url.pathname === `/api/projects/${summary.id}/units` &&
				init?.method === "PATCH"
			) {
				const { reserved } = JSON.parse(String(init.body)) as {
					reserved: number;
				};
				units = { ...units, reserved, remaining: reserved - units.used };
				summary = { ...summary, units: { ...summary.units, reserved } };
				return json(summary);
			}
			if (url.pathname === `/api/projects/${summary.id}/units`) {
				unitsReads.push(Date.now());
				return options.unitsResponse ? options.unitsResponse() : json(units);
			}
			if (
				url.pathname === `/api/projects/${summary.id}/structure` &&
				init?.method === "POST"
			) {
				const body = JSON.parse(String(init.body)) as CreateStructure;
				sent.push(body);
				if (options.createAndLoseResponse) {
					const first = body.locations[0];
					if (!first) throw new Error("missing tower");
					structure = structureOf([{ ...tower("Torre A"), id: first.id }]);
					created.push(body);
					return Promise.reject(new TypeError("connection lost"));
				}
				if (options.create) return options.create(body, sent.length);
				structure = structureOf([tower("Torre A")]);
				return json({ counts: countsOf(body) }, 201);
			}
			return undefined;
		},
		(url, init) => structureApi(summary.id, structure)(url, init),
	);
	return {
		handler,
		sent,
		created,
		unitsReads,
		setUnits(next: ProjectUnitsBalance) {
			units = next;
		},
		setStructure(next: Structure) {
			structure = next;
		},
	};
}

export function countsOf(body: CreateStructure) {
	const count = (type: string) =>
		body.locations.filter((location) => location.type === type).length;
	return {
		towers: count("tower"),
		floors: count("floor"),
		units: count("unit"),
		commonAreas: count("common_area"),
	};
}

export function open(api: ApiHandler, path = WIZARD_PATH) {
	const stub = stubApi(signedIn, { api });
	return { ...renderAt(path), ...stub };
}

export async function typeInto(name: string, value: string, at = 0) {
	const fields = await screen.findAllByRole("textbox", { name });
	const field = nth(fields, at);
	await user.clear(field);
	if (value) await user.type(field, value);
}

export async function describeTower(
	last: string,
	finals: string,
	options: { first?: string; at?: number } = {},
) {
	const at = options.at ?? 0;
	await typeInto("Primeiro andar", options.first ?? "1", at);
	await typeInto("Último andar", last, at);
	await typeInto("Finais", finals, at);
}

export const hallCheckbox = (at = 0) =>
	nth(screen.getAllByRole("checkbox", { name: "Hall em cada andar" }), at);

export async function checkHall(at = 0) {
	await user.click(hallCheckbox(at));
}

export const rangeRegion = (number: number, at = 0) =>
	nth(screen.getAllByRole("region", { name: `Faixa ${number}` }), at);

export const createButton = () =>
	screen.findByRole("button", { name: /Criar estrutura|Criando estrutura…/ });

export const towersStep = () =>
	within(screen.getByRole("region", { name: "Torres e andares" }));
export const commonAreasStep = () =>
	within(nth(screen.getAllByRole("region", { name: "Áreas comuns" }), 0));
export const floorAreaForm = () =>
	within(screen.getByRole("form", { name: "Área comum num andar" }));
export const typologiesStep = () =>
	within(screen.getByRole("region", { name: "Tipologias" }));

export async function addFloorArea(name: string, floor: string) {
	await user.click(
		await commonAreasStep().findByRole("button", {
			name: "Área comum num andar",
		}),
	);
	await user.type(
		screen.getByRole("textbox", { name: "Nome da área comum" }),
		name,
	);
	await user.selectOptions(
		screen.getByRole("combobox", { name: "Andar" }),
		`${floor}º andar`,
	);
	await user.click(
		floorAreaForm().getByRole("button", { name: "Adicionar ao andar" }),
	);
	await screen.findByText(`· Torre A, ${floor}º andar`);
}

export const floorAreaRow = (name: string) =>
	commonAreasStep()
		.getByRole("button", { name: `Tirar ${name}` })
		.closest("li");
export const ruleGroup = (number: number) =>
	screen.getByRole("group", { name: `Regra ${number}` });

export async function addTypology(name = "Tipologia B") {
	await user.click(
		typologiesStep().getByRole("button", { name: "Nova tipologia" }),
	);
	const dialog = within(
		await screen.findByRole("dialog", { name: "Nova tipologia" }),
	);
	const field = dialog.getByRole("textbox", { name: "Nome" });
	await user.clear(field);
	await user.type(field, name);
	await user.click(dialog.getByRole("button", { name: "Criar" }));
	await screen.findByDisplayValue(name);
}

export async function addRule() {
	await user.click(typologiesStep().getByRole("button", { name: "Regra" }));
}

export const finalsButton = (number: number) =>
	within(
		screen.getByRole("group", { name: `Regra ${number}`, hidden: true }),
	).getByRole("button", { name: `Finais da regra ${number}`, hidden: true });

export async function chooseFinals(number: number, ...items: string[]) {
	await user.click(finalsButton(number));
	const menu = await screen.findByRole("menu", {
		name: `Finais da regra ${number}`,
	});
	for (const item of items) {
		await user.click(
			within(menu).getByRole("menuitemcheckbox", { name: item }),
		);
	}
	await user.keyboard("{Escape}");
	await waitFor(() =>
		expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
	);
}

export async function chooseFloors(number: number, from: string, to: string) {
	await user.selectOptions(
		screen.getByRole("combobox", { name: `Do andar da regra ${number}` }),
		from,
	);
	await user.selectOptions(
		screen.getByRole("combobox", { name: `Até o andar da regra ${number}` }),
		to,
	);
}

export function changeInOtherTab() {
	const key = structureDraftKey(signedIn.user.id, OBRA.id);
	const stored = readStructureDraft(key);
	const range = stored?.draft.towers[0]?.ranges[0];
	if (!stored || !range) throw new Error("missing saved range");
	range.last = "9";
	writeStructureDraft(key, stored);
	act(() =>
		window.dispatchEvent(
			new StorageEvent("storage", { key, newValue: localStorage.getItem(key) }),
		),
	);
}

export const typeA = typologyOf("Tipologia A", ["Sala", "Quarto"]);
export const typeB = typologyOf("Tipologia B", ["Sala"]);

export function typedFloors(
	from: number,
	to: number,
	typeNames: string[],
): StructureFloor[] {
	return Array.from({ length: to - from + 1 }, (_, at) => {
		const number = from + at;
		return floor(
			`${number}º andar`,
			typeNames.map((typology, unit) => ({
				name: `${number}${String(unit + 1).padStart(2, "0")}`,
				typology,
			})),
			["Hall"],
		);
	});
}

export function scenario(
	options: {
		summary?: ProjectSummary;
		reserved?: number;
		remaining?: number;
		several?: boolean;
		towerB?: StructureTower;
		create?: Parameters<typeof writableApi>[2] extends infer O
			? O extends { create?: infer C }
				? C
				: never
			: never;
	} = {},
) {
	const towerA = tower("Torre A", typedFloors(1, 2, ["Tipologia A"]));
	const towerB =
		options.towerB ??
		tower("Torre B", [
			floor("Térreo", [], ["Hall de entrada"]),
			...typedFloors(1, 10, [
				"Tipologia A",
				"Tipologia B",
				"Tipologia A",
				"Tipologia B",
			]),
		]);
	const structure: Structure = structureOf(
		options.several === false ? [towerB] : [towerA, towerB],
	);
	const summary: ProjectSummary = {
		...(options.summary ?? OBRA),
		units: { reserved: options.reserved ?? 100, used: 0 },
	};
	const api = writableApi(summary, structure, {
		remaining: options.remaining ?? 12,
		...(options.create && { create: options.create }),
	});
	const handler = combine(
		typologiesApi(summary.id, { typologies: [typeA, typeB] }),
		api.handler,
	);
	return { ...api, handler, towerB, structure };
}

export const pathFor = (towerId: string, projectId = OBRA.id) =>
	`/projects/${projectId}/structure/new?tower=${towerId}`;

export const dropRule = (number: number) =>
	user.click(
		within(ruleGroup(number)).getByRole("button", {
			name: `Tirar a regra ${number}`,
		}),
	);

export const addButton = () =>
	screen.findByRole("button", {
		name: /^(Adicionar \d+ andares?|Adicionar andares|Adicionando andares…)$/,
	});

export async function toStepOnPhone(title: string) {
	const heading = () =>
		screen.queryByRole("heading", { level: 2, name: title });
	for (let taps = 0; taps < 6 && !heading(); taps++) {
		await user.click(
			await screen.findByRole("button", { name: /^Continuar · / }),
		);
	}
	await screen.findByRole("heading", { level: 2, name: title });
}

export function seedDraft(
	change: (draft: WizardDraft) => WizardDraft = (draft) => draft,
) {
	const key = structureDraftKey(signedIn.user.id, OBRA.id);
	writeStructureDraft(key, {
		version: STRUCTURE_DRAFT_VERSION,
		draft: storeWizardDraft(change(initialDraft())),
	});
	return key;
}
