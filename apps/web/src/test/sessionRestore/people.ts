import { screen, within } from "@testing-library/react";
import { expect } from "vitest";
import { invitationsServer } from "@/test/invitationsApi";
import { GUILHERME, peopleApi, personPath, viewerOnly } from "@/test/peopleApi";
import { organization } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import { combine } from "@/test/structureApi/combine";
import { CASA_MOINHOS, teamAdditionsServer } from "@/test/teamAdditionsApi";
import { CANCEL } from "./entries";
import { byRole, click, type Entry, type Page, user } from "./entry";

const ADD = "Adicionar pessoas";
const TO_PROJECT = "Pôr em outra obra";
const CONTACT = "monica.dias@canteiro.test";
const GUILHERME_NAME = "Guilherme Araújo";
const form = async () =>
	within(await screen.findByRole("dialog", { name: ADD }));
const projectBox = async () =>
	(await form()).findByRole("checkbox", { name: CASA_MOINHOS.name });
const currentRole = async (name: string, label: string) =>
	(await form()).getByRole("button", { name: `Papel de ${name}: ${label}` });

async function fillGeneralInvite() {
	const field = (await form()).getByRole("combobox", { name: "Pessoas" });
	await user.type(field, CONTACT);
	await user.click(
		await (await form()).findByRole("option", { name: `Convidar ${CONTACT}` }),
	);
	await user.click(await currentRole(CONTACT, "Assistente"));
	await user.click((await form()).getByRole("radio", { name: "Gerente" }));
}

function listEntry(alone: boolean): Entry {
	return {
		open: click("button", ADD),
		fill: fillGeneralInvite,
		expectTyped: async () => {
			expect(await currentRole(CONTACT, "Gerente")).toBeVisible();
			expect(await projectBox()).not.toBeChecked();
		},
		expectCurrent: async () => {
			expect(
				(await form()).queryByRole("button", { name: `Tirar ${CONTACT}` }),
			).not.toBeInTheDocument();
			expect(await projectBox()).not.toBeChecked();
		},
		submit: click("button", "Adicionar 1 pessoa"),
		cancel: CANCEL,
		shows: [ADD],
		focusAfterCancel: byRole("button", ADD),
		...(alone ? {} : { focusAfterSave: byRole("button", ADD) }),
		request: "POST /api/invitations",
	};
}

function personEntry(): Entry {
	return {
		open: click("button", TO_PROJECT),
		fill: async () => {
			await user.click(await currentRole(GUILHERME_NAME, "Gerente"));
			await user.click(
				(await form()).getByRole("radio", { name: "Assistente" }),
			);
			await user.click(await projectBox());
		},
		expectTyped: async () => {
			expect(await currentRole(GUILHERME_NAME, "Assistente")).toBeVisible();
			expect(await projectBox()).toBeChecked();
		},
		expectCurrent: async () => {
			expect(await currentRole(GUILHERME_NAME, "Gerente")).toBeVisible();
			expect(await projectBox()).not.toBeChecked();
		},
		submit: click("button", "Adicionar 1 pessoa"),
		cancel: CANCEL,
		shows: [ADD],
		focusAfterCancel: byRole("button", TO_PROJECT),
		focusAfterSave: byRole("button", TO_PROJECT),
		request: "POST /api/organization/team-additions",
	};
}

function serverFor(alone: boolean) {
	return expiringServer(
		combine(
			peopleApi(alone ? { people: viewerOnly() } : {}).handler,
			invitationsServer().handler,
			teamAdditionsServer({ teams: {} }).handler,
		),
		{ organization: { ...organization, role: "admin" } },
	);
}

export function peoplePage(alone: boolean): Page {
	return {
		path: "/people",
		ready: () =>
			screen.findByText(alone ? "Só você por aqui" : "Na construtora", {
				exact: true,
			}),
		inline: [],
		entries: { addPeople: listEntry(alone) },
		server: serverFor(alone),
	};
}

export function personPage(): Page {
	return {
		path: personPath(GUILHERME),
		ready: () => screen.findByText(GUILHERME_NAME, { selector: "h1" }),
		inline: [],
		entries: { addToProject: personEntry() },
		server: serverFor(false),
	};
}
