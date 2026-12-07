import type { ProjectSummary, Typology } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	problem,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	configurationSectionsApi,
	type TypologyWrite,
	typologyOf,
	typologyServer,
} from "@/test/structureApi/typologies";

export const OBRA: ProjectSummary = { ...project(7), name: "Casa Moinhos" };
export const CONFIG_PATH = `/projects/${OBRA.id}/configuration`;

export const tipologiaA = typologyOf(
	"Tipologia A",
	["Sala", "Cozinha", "Sacada", "Quarto", "Banheiro", "Suíte", "Despensa"],
	{ locations: 44, changed: 1 },
);
export const hallPadrao = typologyOf(
	"Hall padrão",
	["Circulação", "Escada", "Elevadores"],
	{ locationType: "common_area", locations: 16 },
);
export const tipologiaB = typologyOf(
	"Tipologia B",
	["Sala", "Quarto", "Banheiro"],
	{
		locations: 18,
	},
);
export const corredor = typologyOf("Corredor", ["Circulação"], {
	locationType: "common_area",
});
export const cobertura = typologyOf("Cobertura", []);
export const hallSocial = typologyOf("Hall social", ["Recepção"], {
	locationType: "common_area",
	locations: 1,
});
export const duplex = typologyOf("Duplex", ["Sala"], { locations: 1 });
export const garagem = typologyOf("Garagem", ["Vagas"], {
	locationType: "common_area",
	locations: 2,
});

export const EIGHT = [
	tipologiaA,
	hallPadrao,
	tipologiaB,
	corredor,
	cobertura,
	hallSocial,
	duplex,
	garagem,
];
export const SIX = [
	tipologiaA,
	hallPadrao,
	tipologiaB,
	corredor,
	cobertura,
	duplex,
];

export function deferred() {
	let resolve: (response: Response) => void = () => {};
	const promise = new Promise<Response>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}

export function typologiesApi({
	summary = OBRA,
	typologies = EIGHT,
	answer,
}: {
	summary?: ProjectSummary;
	typologies?: Typology[];
	answer?: (
		write: TypologyWrite,
		attempt: number,
	) => Promise<Response> | undefined;
} = {}) {
	const server = typologyServer(OBRA.id, typologies, answer);
	const handler: ApiHandler = combine(
		(url) =>
			url.pathname === `/api/projects/${OBRA.id}` ? json(summary) : undefined,
		server.handler,
		configurationSectionsApi(OBRA.id, emptyStructure),
	);
	return { handler, writes: server.writes, server };
}

export async function openConfiguration(
	handler: ApiHandler,
	first = "Tipologia A",
) {
	const stubbed = stubApi(signedIn, { api: handler });
	renderAt(CONFIG_PATH);
	await screen.findByRole("heading", { level: 3, name: "Tipologias" });
	await card().findByText(first);
	return stubbed;
}

export const card = () =>
	within(screen.getByRole("region", { name: "Tipologias" }));
export const group = (name: "Unidades" | "Áreas comuns") =>
	within(card().getByRole("region", { name }));
export const rowsOf = (name: "Unidades" | "Áreas comuns") =>
	group(name)
		.queryAllByRole("button", { expanded: false })
		.filter((button) => !button.hasAttribute("aria-haspopup"))
		.map((button) => button.firstElementChild?.textContent);
export const roomsUnder = (name: string) =>
	within(
		card()
			.getByRole("button", { name: new RegExp(`^${name}`), expanded: true })
			.closest("li") ?? document.body,
	)
		.getAllByRole("listitem")
		.map((item) => item.textContent);
export const row = (name: string) =>
	card().getByRole("button", { name: new RegExp(`^${name}`), expanded: false });
export const createButton = (name: string) =>
	card().getByRole("button", { name });
export const field = () =>
	screen.getByRole("combobox", { name: /^Novo cômodo da / });
export const removeButtons = () =>
	screen.queryAllByRole("button", { name: /^Tirar / });

export async function chooseFromMenu(typeName: string, action: string) {
	await userEvent.click(
		await screen.findByRole("button", { name: `Ações da ${typeName}` }),
	);
	await userEvent.click(await screen.findByRole("menuitem", { name: action }));
}

export async function addRoom(name: string) {
	await userEvent.type(field(), `${name}{Enter}`);
}

export function sentRooms(write: TypologyWrite) {
	return (write.body as { rooms: { id: string; name: string }[] }).rooms;
}

export const copyDialog = (name = "Tipologia A") =>
	within(screen.getByRole("dialog", { name: `Copiar ${name}` }));
export const nameField = () =>
	screen.getByRole("textbox", { name: "Nome da cópia" });
export const copyList = (name = "Tipologia A") =>
	copyDialog(name)
		.getAllByRole("listitem")
		.map((item) => item.textContent);
export const typologyWrites = (writes: TypologyWrite[]) =>
	writes.filter(({ method }) => method === "POST");

export const SUITE = {
	id: "0190b000-0000-7000-8000-00000000a002",
	name: "Suíte",
};
export const CHANGED =
	"Outra pessoa salvou enquanto você editava. Confira a lista atual antes de salvar de novo.";

export function listGoesOffline(api: ReturnType<typeof typologiesApi>) {
	const state = { offline: false };
	const handler = combine(
		(url, init) =>
			state.offline &&
			(init?.method ?? "GET") === "GET" &&
			url.pathname === `/api/projects/${OBRA.id}/typologies`
				? problem(500, "INTERNAL_ERROR")
				: undefined,
		api.handler,
	);
	return { handler, state };
}
