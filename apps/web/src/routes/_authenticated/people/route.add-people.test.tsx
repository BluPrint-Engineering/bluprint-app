import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	choose,
	chosenNames,
	chosenRow,
	dialog,
	invite,
	peopleField,
	projectBox,
	submitButton,
	user,
} from "@/test/addPeopleScreen";
import { invitationsServer } from "@/test/invitationsApi";
import { GUILHERME, openPeople, personPath, RAFAEL } from "@/test/peopleApi";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { combine } from "@/test/structureApi/combine";
import {
	CASA_MOINHOS,
	RESIDENCIAL_AURORA,
	teamAdditionsServer,
} from "@/test/teamAdditionsApi";

const CONTACT = "beatriz.mendes@canteiro.test";
const ROLE = `Papel de ${CONTACT}: Assistente`;
const ADD = "Adicionar pessoas";

function setup(path = "/people") {
	const additions = teamAdditionsServer({ teams: {} });
	const invitations = invitationsServer();
	const opened = openPeople(path, {
		api: combine(additions.handler, invitations.handler),
	});
	return { ...opened, additions, invitations };
}

async function openForm(label = ADD) {
	await user.click(await screen.findByRole("button", { name: label }));
	await screen.findByRole("dialog", { name: ADD });
	await dialog().findByRole("checkbox", { name: CASA_MOINHOS.name });
}

async function inviteContact(email: string) {
	const field = peopleField();
	await user.clear(field);
	await user.paste(email);
	await user.click(
		await dialog().findByRole("option", { name: `Convidar ${email}` }),
	);
}

const externalContacts = [
	"ana.ribeiro",
	"beatriz.mendes",
	"bruno.teixeira",
	"carla.lima",
	"daniel.silva",
	"diego.moraes",
	"elisa.costa",
	"fabio.oliveira",
	"fernanda.souza",
	"gabriela.lopes",
	"guilherme.alves",
	"heitor.barros",
	"igor.pereira",
	"joana.nunes",
	"julia.rocha",
	"karina.martins",
	"lucas.santos",
	"lucia.vieira",
	"marcos.lima",
	"marina.costa",
	"mateus.silva",
	"natalia.ramos",
	"paula.rocha",
	"rafael.souza",
	"renata.pinto",
	"roberto.castro",
	"tiago.almeida",
	"vera.nunes",
	"vitor.rocha",
	"yara.azevedo",
].map((contact) => `${contact}@canteiro.test`);

describe("people invitations from Adicionar pessoas (#522)", () => {
	afterEach(resetStubsAndToasts);

	test("opens from the list with no project marked", async () => {
		setup();
		await openForm();
		const boxes = dialog().getAllByRole("checkbox");
		expect(boxes).toHaveLength(2);
		for (const box of boxes) expect(box).not.toBeChecked();
	});

	test.each([
		["Assistente", "assistant"],
		["Gerente", "manager"],
	])(
		"sends a general invitation as %s and rereads Pessoas on close",
		async (label, role) => {
			const { additions, invitations, calls } = setup();
			await openForm();
			await invite(CONTACT);
			if (label === "Gerente") {
				await user.click(
					chosenRow(CONTACT).getByRole("button", { name: ROLE }),
				);
				await user.click(dialog().getByRole("radio", { name: label }));
			}
			await user.click(submitButton("Adicionar 1 pessoa"));
			const list = within(
				await screen.findByRole("region", { name: "Convites" }),
			);
			const row = list.getByRole("listitem");
			expect(row).toHaveTextContent(CONTACT);
			expect(row).toHaveTextContent(label);
			expect(row).toHaveTextContent("sem obra");
			expect(invitations.writes).toEqual([
				{ invitations: [{ email: CONTACT, role }], projectIds: [] },
			]);
			expect(additions.writes).toEqual([]);
			expect(
				calls.filter(({ path }) => path === "/api/organization/people"),
			).toHaveLength(2);
			expect(invitations.reads).toEqual(["organization", "organization"]);
		},
	);

	test("requires a project for a member even when opened from Pessoas", async () => {
		const { additions, invitations } = setup();
		await openForm();
		await choose("Paula", "Paula Rocha");
		await user.click(submitButton("Adicionar 1 pessoa"));
		expect(dialog().getByText("Marque ao menos uma obra.")).toBeVisible();
		expect(additions.writes).toEqual([]);
		expect(invitations.writes).toEqual([]);
	});

	test("refuses the 31st row before either request and sends the first 30 together", async () => {
		const { additions, invitations } = setup();
		await openForm();
		await user.click(projectBox(CASA_MOINHOS.name));
		await choose("Paula", "Paula Rocha");
		for (const email of externalContacts) await inviteContact(email);
		expect(dialog().getByRole("alert")).toHaveTextContent(
			"Envie até 30 pessoas por vez.",
		);
		expect(chosenNames()).toEqual([
			"Paula Rocha",
			...externalContacts.slice(0, 29),
		]);
		expect(additions.writes).toEqual([]);
		expect(invitations.writes).toEqual([]);
		await user.clear(peopleField());
		await user.click(submitButton("Adicionar 30 pessoas"));
		expect(
			await screen.findByText("1 pessoa adicionada e 29 convites enviados"),
		).toBeVisible();
		expect(additions.writes).toHaveLength(1);
		expect(additions.writes[0]?.people).toHaveLength(1);
		expect(invitations.writes).toEqual([
			{
				projectIds: [CASA_MOINHOS.id],
				invitations: externalContacts
					.slice(0, 29)
					.map((email) => ({ email, role: "assistant" })),
			},
		]);
	}, 30_000);
});

describe("Pôr em outra obra (#522)", () => {
	afterEach(resetStubsAndToasts);

	test("preselects the person and their default role but no project", async () => {
		const { additions } = setup(personPath(GUILHERME));
		await openForm("Pôr em outra obra");
		expect(chosenNames()).toEqual(["Guilherme Araújo"]);
		expect(
			chosenRow("Guilherme Araújo").getByRole("button", {
				name: "Papel de Guilherme Araújo: Gerente",
			}),
		).toBeVisible();
		expect(projectBox(CASA_MOINHOS.name)).not.toBeChecked();
		expect(projectBox(RESIDENCIAL_AURORA.name)).not.toBeChecked();
		await user.click(projectBox(RESIDENCIAL_AURORA.name));
		await user.click(submitButton("Adicionar 1 pessoa"));
		await screen.findByText("1 pessoa adicionada");
		expect(additions.writes).toEqual([
			{
				people: [{ userId: GUILHERME, role: "manager" }],
				projectIds: [RESIDENCIAL_AURORA.id],
			},
		]);
	});

	test("does not offer an admin a redundant project action", async () => {
		setup(personPath(RAFAEL));
		await screen.findByRole("heading", { name: "Rafael Souza" });
		expect(
			screen.queryByRole("button", { name: "Pôr em outra obra" }),
		).not.toBeInTheDocument();
	});
});
