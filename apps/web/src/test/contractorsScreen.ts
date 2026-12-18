import type { Contractor, Discipline, ProjectSummary } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
	type ContractorWrite,
	contractorOf,
	contractorServer,
} from "@/test/contractorsApi";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import { baseCatalog } from "@/test/structureApi/disciplines";
import type { Reply } from "@/test/structureApi/tree";

export const AURORA: ProjectSummary = {
	...project(31, "manager"),
	name: "Residencial Aurora",
};
export const CONTRACTORS_PATH = `/projects/${AURORA.id}/contractors`;

export const CATALOG = baseCatalog();

function catalogNamed(name: string): Discipline {
	const discipline = CATALOG.find((each) => each.name === name);
	if (!discipline) throw new Error(`baseCatalog() has no ${name}`);
	return discipline;
}

export const HIDRAULICA = catalogNamed("Hidráulica");
export const ELETRICA = catalogNamed("Elétrica");

export const prototypeContractors = (): Contractor[] => [
	contractorOf("Wack Hidráulica", {
		disciplines: [HIDRAULICA],
		pendingPins: 7,
	}),
	contractorOf("Luz Forte Elétrica", {
		disciplines: [ELETRICA],
		pendingPins: 6,
	}),
	contractorOf("Prime Instalações", {
		disciplines: [HIDRAULICA],
		pendingPins: 1,
	}),
	contractorOf("Fiorini Elétrica", {
		active: false,
		disciplines: [ELETRICA],
		pendingPins: 2,
	}),
];

export function contractorsScreenApi({
	summary = AURORA,
	contractors = prototypeContractors(),
	answer,
}: {
	summary?: ProjectSummary | (() => ProjectSummary);
	contractors?: Contractor[];
	answer?: (write: ContractorWrite, attempt: number) => Reply | undefined;
} = {}) {
	const server = contractorServer(AURORA.id, contractors, answer);
	const handler: ApiHandler = combine((url) => {
		if (url.pathname === `/api/projects/${AURORA.id}`) {
			return json(typeof summary === "function" ? summary() : summary);
		}
		if (url.pathname === `/api/projects/${AURORA.id}/disciplines`) {
			return json({ items: CATALOG });
		}
		return undefined;
	}, server.handler);
	return { handler, server };
}

export function holdReadsAfterAWrite(
	writes: readonly ContractorWrite[],
): ApiHandler {
	return (url, init) =>
		writes.length > 0 &&
		url.pathname === `/api${CONTRACTORS_PATH}` &&
		(init?.method ?? "GET") === "GET"
			? new Promise<Response>(() => {})
			: undefined;
}

export async function openContractors(handler: ApiHandler) {
	const stubbed = stubApi(signedIn, { api: handler });
	renderAt(CONTRACTORS_PATH);
	await screen.findByRole("heading", { level: 1, name: "Empresas da obra" });
	await screen.findByRole("region", { name: "Ativas" });
	return stubbed;
}

export const section = (name: "Ativas" | "Desativadas") =>
	within(screen.getByRole("region", { name }));

export const rowNames = (name: "Ativas" | "Desativadas") =>
	section(name)
		.queryAllByRole("listitem")
		.map((item) => item.firstElementChild?.firstElementChild?.textContent)
		.filter((text) => text !== undefined);

export const rowOf = (name: string) =>
	within(
		screen
			.getAllByRole("listitem")
			.find(
				(item) =>
					item.firstElementChild?.firstElementChild?.textContent === name,
			) ?? document.body,
	);

export async function chooseFromMenu(name: string, action: string) {
	await userEvent.click(
		await screen.findByRole("button", { name: `Ações de ${name}` }),
	);
	await userEvent.click(await screen.findByRole("menuitem", { name: action }));
}

export const dialog = () => within(screen.getByRole("dialog"));
export const confirmation = () => within(screen.getByRole("alertdialog"));
export const nameField = () => dialog().getByRole("textbox", { name: "Nome" });
export const disciplineBox = (name: string) =>
	dialog().getByRole("checkbox", { name });
