import { screen, within } from "@testing-library/react";
import { expect } from "vitest";
import { auroraTeam } from "@/test/addPeopleScreen";
import { invitationsServer } from "@/test/invitationsApi";
import { expiringServer } from "@/test/sessionExpiry";
import { combine } from "@/test/structureApi/combine";
import {
	CASA_MOINHOS,
	RESIDENCIAL_AURORA,
	teamAdditionsServer,
} from "@/test/teamAdditionsApi";
import { casaMoinhosTeam } from "@/test/teamApi";
import { TEAM_PATH, teamScreenApi } from "@/test/teamScreen";
import { CANCEL } from "./entries";
import { byRole, click, type Entry, type Page, user } from "./entry";

const form = async () =>
	within(await screen.findByRole("dialog", { name: "Adicionar pessoas" }));

const chosenNames = async () =>
	(await form())
		.queryAllByRole("button", { name: /^Tirar / })
		.map((button) => button.getAttribute("aria-label"));

const roleOf = async (name: string) =>
	(await form()).getByRole("button", {
		name: new RegExp(`^Papel de ${name}:`),
	});

const projectBox = async (name: string) =>
	(await form()).getByRole("checkbox", { name });

async function choose(term: string, name: string) {
	const field = (await form()).getByRole("combobox", { name: "Pessoas" });
	await user.type(field, term);
	await user.click(
		await (await form()).findByRole("option", { name: new RegExp(`^${name}`) }),
	);
}

const addPeople: Entry = {
	open: click("button", "Adicionar pessoas"),
	fill: async () => {
		await choose("gui", "Guilherme Moura");
		await choose("mar", "Marina Costa");
		await user.click(await roleOf("Marina Costa"));
		await user.click((await form()).getByRole("radio", { name: "Assistente" }));
		await user.click(await projectBox(RESIDENCIAL_AURORA.name));
	},
	expectTyped: async () => {
		expect(await chosenNames()).toEqual([
			"Tirar Guilherme Moura",
			"Tirar Marina Costa",
		]);
		expect(await roleOf("Marina Costa")).toHaveTextContent("Assistente");
		expect(await projectBox(CASA_MOINHOS.name)).toBeChecked();
		expect(await projectBox(RESIDENCIAL_AURORA.name)).toBeChecked();
	},
	expectCurrent: async () => {
		expect(await chosenNames()).toEqual([]);
		expect(await projectBox(CASA_MOINHOS.name)).toBeChecked();
		expect(await projectBox(RESIDENCIAL_AURORA.name)).not.toBeChecked();
	},
	submit: click("button", "Adicionar 2 pessoas"),
	cancel: CANCEL,
	shows: ["Adicionar pessoas"],
	focusAfterCancel: byRole("button", "Adicionar pessoas"),
	focusAfterSave: byRole("button", "Adicionar pessoas"),
	request: "POST /api/organization/team-additions",
};

export function teamPage(): Page {
	const team = casaMoinhosTeam("admin");
	const additions = teamAdditionsServer({
		teams: { [CASA_MOINHOS.id]: team, [RESIDENCIAL_AURORA.id]: auroraTeam() },
	});
	const server = expiringServer(
		combine(
			additions.handler,
			invitationsServer().handler,
			teamScreenApi({ role: "admin", team }).handler,
		),
	);
	return {
		path: TEAM_PATH,
		ready: () => screen.findByRole("region", { name: "Na obra", hidden: true }),
		inline: [],
		entries: { addPeople },
		server,
	};
}
