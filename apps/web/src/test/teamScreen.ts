import type {
	ProjectAccessRole,
	ProjectStatus,
	ProjectSummary,
	ProjectTeam,
} from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import type { Reply } from "@/test/structureApi/tree";
import { casaMoinhosTeam, type TeamWrite, teamServer } from "@/test/teamApi";

export const casaMoinhos = (
	role: ProjectAccessRole,
	status: ProjectStatus = "active",
): ProjectSummary => ({ ...project(41, role, status), name: "Casa Moinhos" });

export const TEAM_PATH = `/projects/${casaMoinhos("admin").id}/team`;

export function teamScreenApi({
	role,
	status = "active",
	summary,
	team = casaMoinhosTeam(role === "admin" ? "admin" : role),
	answer,
}: {
	role: ProjectAccessRole;
	status?: ProjectStatus;
	summary?: () => Reply;
	team?: ProjectTeam;
	answer?: (write: TeamWrite, attempt: number) => Reply | undefined;
}) {
	const obra = casaMoinhos(role, status);
	const server = teamServer(obra.id, team, answer);
	const handler: ApiHandler = combine(
		(url) =>
			url.pathname === `/api/projects/${obra.id}`
				? (summary?.() ?? json(obra))
				: undefined,
		server.handler,
	);
	return { handler, server };
}

export function holdReadsAfterAWrite(writes: readonly TeamWrite[]): ApiHandler {
	return (url, init) =>
		writes.length > 0 &&
		url.pathname === `/api${TEAM_PATH}` &&
		(init?.method ?? "GET") === "GET"
			? new Promise<Response>(() => {})
			: undefined;
}

export async function openTeam(handler: ApiHandler) {
	const stubbed = stubApi(signedIn, { api: handler });
	const app = renderAt(TEAM_PATH);
	await screen.findByRole("region", { name: "Na obra" });
	return { ...stubbed, ...app };
}

export const onProject = () =>
	within(screen.getByRole("region", { name: "Na obra" }));

const nameOf = (item: HTMLElement) =>
	item.children[1]?.firstElementChild?.firstElementChild?.textContent ?? "";

export const rowNames = () =>
	onProject().queryAllByRole("listitem").map(nameOf);

export const rowOf = (name: string) => {
	const row = onProject()
		.queryAllByRole("listitem")
		.find((item) => nameOf(item) === name);
	if (!row) throw new Error(`No row for ${name} in Na obra`);
	return within(row);
};

export const menuButtons = () =>
	screen.queryAllByRole("button", { name: /^Ações de / });

export async function openMenuOf(name: string) {
	await userEvent.click(
		await screen.findByRole("button", { name: `Ações de ${name}` }),
	);
	return within(await screen.findByRole("menu"));
}

export async function chooseFromMenu(name: string, item: string) {
	const menu = await openMenuOf(name);
	const option =
		menu.queryByRole("menuitemradio", { name: item }) ??
		menu.getByRole("menuitem", { name: item });
	await userEvent.click(option);
}

export const filter = (name: RegExp) => screen.getByRole("radio", { name });
