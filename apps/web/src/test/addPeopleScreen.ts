import type {
	ProjectAccessRole,
	ProjectTeam,
	TeamAdditionPerson,
	TeamAdditionProject,
} from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { invitationsServer } from "@/test/invitationsApi";
import { combine } from "@/test/structureApi/combine";
import type { Reply } from "@/test/structureApi/tree";
import {
	CASA_MOINHOS,
	RESIDENCIAL_AURORA,
	type TeamAdditionWrite,
	teamAdditionsServer,
} from "@/test/teamAdditionsApi";
import { casaMoinhosTeam, memberOf, teamOf } from "@/test/teamApi";
import { openTeam, teamScreenApi } from "@/test/teamScreen";

export const user = userEvent.setup({ delay: null });

export const auroraTeam = (): ProjectTeam =>
	teamOf([
		memberOf("Rafael Souza", "manager"),
		memberOf("Tiago Almeida", "assistant"),
	]);

export async function openTeamWithAdditions({
	role = "admin",
	people,
	emails,
	projects,
	answer,
	invitations: invited = {},
}: {
	role?: ProjectAccessRole;
	people?: readonly TeamAdditionPerson[];
	emails?: Readonly<Record<string, string>>;
	projects?: readonly TeamAdditionProject[];
	answer?: (write: TeamAdditionWrite, attempt: number) => Reply | undefined;
	invitations?: Parameters<typeof invitationsServer>[0];
} = {}) {
	const team = casaMoinhosTeam(role === "admin" ? "admin" : role);
	const additions = teamAdditionsServer({
		...(people && { people }),
		...(emails && { emails }),
		...(projects && { projects }),
		teams: { [CASA_MOINHOS.id]: team, [RESIDENCIAL_AURORA.id]: auroraTeam() },
		...(answer && { answer }),
	});
	const invitations = invitationsServer({
		...(projects && { projects }),
		...invited,
	});
	const opened = await openTeam(
		combine(
			additions.handler,
			invitations.handler,
			teamScreenApi({ role, team }).handler,
		),
	);
	return { ...opened, additions, invitations };
}

export const addButton = () =>
	screen.getByRole("button", { name: "Adicionar pessoas" });

export async function openAddPeople(
	options: Parameters<typeof openTeamWithAdditions>[0] = {},
) {
	const opened = await openTeamWithAdditions(options);
	await user.click(addButton());
	await screen.findByRole("dialog", { name: "Adicionar pessoas" });
	return opened;
}

export const dialog = () =>
	within(screen.getByRole("dialog", { name: "Adicionar pessoas" }));

export const peopleField = () =>
	dialog().getByRole("combobox", { name: "Pessoas" });

export async function search(text: string) {
	await user.clear(peopleField());
	await user.type(peopleField(), text);
}

export const searchNote = async (title: string) =>
	(await dialog().findByText(title)).closest<HTMLElement>("[role=status]");

export const results = async () =>
	within(
		await dialog().findByRole("listbox", { name: "Pessoas da construtora" }),
	);

export const resultTexts = async () =>
	(await results()).getAllByRole("option").map((option) => option.textContent);

export const option = async (name: string) =>
	(await results()).getByRole("option", { name: new RegExp(`^${name}`) });

export async function choose(term: string, name: string) {
	await search(term);
	await user.click(await option(name));
}

export const chosenList = () =>
	dialog().queryByRole("list", { name: "Pessoas escolhidas" });

export const chosenNames = () =>
	dialog()
		.queryAllByRole("button", { name: /^Tirar / })
		.map((button) => button.getAttribute("aria-label")?.replace("Tirar ", ""));

export const projectBox = (name: string) =>
	dialog().getByRole("checkbox", { name });

export const projectNames = () =>
	within(dialog().getByRole("list", { name: "Obras" }))
		.getAllByRole("checkbox")
		.map((box) => box.getAttribute("aria-labelledby"))
		.map((id) => (id && document.getElementById(id)?.textContent) ?? "");

export const submitButton = (name: string | RegExp) =>
	dialog().getByRole("button", { name });

export async function invite(email: string) {
	await search(email);
	await user.click(await option(`Convidar ${email}`));
}

export const chosenRow = (name: string) => {
	const row = dialog()
		.getByRole("button", { name: `Tirar ${name}` })
		.closest("li");
	if (!row) throw new Error(`No chosen row for ${name}`);
	return within(row);
};
