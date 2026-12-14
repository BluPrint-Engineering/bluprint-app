import type {
	CreateDiscipline,
	Discipline,
	LocationDetail,
	ProjectSummary,
} from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { nth } from "@/test/nth";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogApi,
	catalogDiscipline,
	disciplinesApi,
} from "@/test/structureApi/disciplines";
import { structureApi } from "@/test/structureApi/structure";

export const EVERYWHERE = "Em todas as unidades e áreas comuns";

export const OBRA: ProjectSummary = { ...project(3), name: "Casa Moinhos" };

export const user = userEvent.setup({ delay: null });

export function serverFor({
	summary = OBRA,
	extras = [],
	answer,
}: {
	summary?: ProjectSummary;
	extras?: Discipline[];
	answer?: (body: CreateDiscipline, attempt: number) => Response | undefined;
} = {}) {
	const second = floor("2º andar", ["201", "202"], ["Hall"]);
	const towerA = tower("Torre A", [second]);
	const structure = structureOf([towerA]);
	const catalog = [...baseCatalog(), ...extras];
	const listed = (applies: (discipline: Discipline) => boolean) =>
		catalog
			.filter(({ type }) => type !== "general")
			.map((each) => ({
				id: each.id,
				name: each.name,
				applies: applies(each),
			}));
	const leaf = listed(({ type, appliesEverywhere }) =>
		type === "base" ? true : appliesEverywhere,
	);
	const parent = listed(({ type }) => type === "base");
	const details: Record<string, Partial<LocationDetail>> = {
		[nth(second.units, 0).id]: { disciplines: leaf },
		[nth(second.commonAreas, 0).id]: { disciplines: leaf },
		[second.id]: { disciplines: parent },
		[towerA.id]: { disciplines: parent },
	};
	const disciplines = catalogApi(OBRA.id, structure, details, {
		catalog,
		...(answer && { answer }),
	});
	const handler: ApiHandler = combine(
		disciplines.handler,
		disciplinesApi(OBRA.id, details).handler,
		(url) =>
			url.pathname === `/api/projects/${OBRA.id}` ? json(summary) : undefined,
		structureApi(OBRA.id, structure, details),
	);
	return {
		handler,
		created: disciplines.created,
		unit201: nth(second.units, 0),
		hall: nth(second.commonAreas, 0),
		second,
		towerA,
	};
}

export function response(status: number, body: object) {
	return new Response(JSON.stringify(body), { status });
}

export function refusal(code: string, extra: object = {}) {
	return response(409, {
		type: "about:blank",
		title: "Conflict",
		status: 409,
		code,
		...extra,
	});
}

export async function open(
	handler: ApiHandler,
	locationId: string,
	title: string,
) {
	const stubbed = stubApi(signedIn, { api: handler });
	renderAt(`/projects/${OBRA.id}/locations/${locationId}`);
	await screen.findByRole("heading", { level: 1, name: title });
	return stubbed;
}

export const newButton = () =>
	screen.findByRole("button", { name: "Nova disciplina" });
export const dialog = () =>
	screen.getByRole("dialog", { name: "Nova disciplina" });
export const nameField = () =>
	within(dialog()).getByRole("textbox", { name: "Nome" });
export const scope = (name: typeof EVERYWHERE | "Só onde for ligada") =>
	within(dialog()).getByRole("radio", { name });
export const createButton = () =>
	within(dialog()).getByRole("button", { name: /^(Criar|Criando…)$/ });

export async function fill(
	name: string,
	choice?: typeof EVERYWHERE | "Só onde for ligada",
) {
	await user.click(await newButton());
	await user.type(nameField(), name);
	if (choice) await user.click(scope(choice));
}

export function extrasNamed(count: number): Discipline[] {
	return Array.from({ length: count }, (_, index) =>
		catalogDiscipline(`Extra ${index + 1}`),
	);
}
