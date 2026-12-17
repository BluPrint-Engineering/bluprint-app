import type { TeamAdditionPerson } from "@bluprint/shared";
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	choose,
	chosenNames,
	chosenRow,
	dialog,
	invite,
	openAddPeople,
	option,
	peopleField,
	projectBox,
	resultTexts,
	search,
	searchNote,
	submitButton,
	user,
} from "@/test/addPeopleScreen";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { CASA_MOINHOS, RESIDENCIAL_AURORA } from "@/test/teamAdditionsApi";
import { memberOf } from "@/test/teamApi";

afterEach(resetStubsAndToasts);

const BRUNO = "bruno.teixeira@gmail.com";
const LUCIA = "lucia.prado@gmail.com";
const PARTIAL = "Termine o e-mail para convidar, como nome@empresa.com.br.";

const roleButton = (name: string) =>
	dialog().getByRole("button", { name: new RegExp(`^Papel de ${name}:`) });

const roleChoices = () =>
	dialog()
		.getAllByRole("radio")
		.map((radio) => radio.textContent);

const twentyNinePeople: TeamAdditionPerson[] = [
	"Ana",
	"Bruno",
	"Carlos",
	"Daniela",
	"Eduardo",
	"Fernanda",
	"Gustavo",
	"Helena",
]
	.flatMap((first) =>
		["Silva", "Santos", "Oliveira", "Pereira"].map((last) => ({
			...memberOf(`${first} ${last} Lima`, "assistant"),
			role: "assistant" as const,
		})),
	)
	.slice(0, 29);

describe("invite by e-mail in Adicionar pessoas (issue #463)", () => {
	test("A4: a complete e-mail the search did not find becomes Convidar <e-mail>, and its row keeps the envelope and Convite", async () => {
		await openAddPeople({ role: "manager" });

		await search(BRUNO);

		expect(await resultTexts()).toEqual([`Convidar ${BRUNO}`]);
		await user.click(await option(`Convidar ${BRUNO}`));
		expect(chosenNames()).toEqual([BRUNO]);
		expect(chosenRow(BRUNO).getByText("Convite")).toBeVisible();
		expect(chosenRow(BRUNO).getByText("Assistente")).toBeVisible();
		expect(peopleField()).toHaveValue("");
	});

	test("A4: an e-mail the search finds shows that person instead of an invite", async () => {
		await openAddPeople({
			emails: {
				"guilherme.moura@construtorahorizonte.com.br": "Guilherme Moura",
			},
		});

		await search("guilherme.moura@construtorahorizonte.com.br");

		expect(await resultTexts()).toEqual([
			expect.stringContaining("Guilherme Moura"),
		]);
	});

	test("A6: the manager mixes a member and an invite, both fixed as Assistente", async () => {
		await openAddPeople({ role: "manager" });

		await choose("gui", "Guilherme Moura");
		await invite(BRUNO);
		await user.click(projectBox(RESIDENCIAL_AURORA.name));

		expect(chosenNames()).toEqual(["Guilherme Moura", BRUNO]);
		expect(dialog().queryAllByRole("button", { name: /^Papel de / })).toEqual(
			[],
		);
		expect(chosenRow("Guilherme Moura").getByText("Assistente")).toBeVisible();
		expect(chosenRow(BRUNO).getByText("Assistente")).toBeVisible();
		expect(projectBox(CASA_MOINHOS.name)).toBeChecked();
		expect(projectBox(RESIDENCIAL_AURORA.name)).toBeChecked();
		expect(submitButton("Adicionar 2 pessoas")).toBeEnabled();
	});

	test("A9: the admin invites as Admin with Todas as obras and sends it without a project", async () => {
		const { invitations } = await openAddPeople();
		await invite(LUCIA);

		await user.click(roleButton(LUCIA));
		expect(roleChoices()).toEqual(["Admin", "Gerente", "Assistente"]);
		await user.click(dialog().getByRole("radio", { name: "Admin" }));
		await user.click(projectBox(CASA_MOINHOS.name));

		expect(roleButton(LUCIA)).toHaveTextContent("Admin");
		expect(chosenRow(LUCIA).getByText("Convite")).toBeVisible();
		expect(chosenRow(LUCIA).getByText("Todas as obras")).toBeVisible();
		expect(
			dialog().getByRole("heading", { name: "Obras opcional para convite" }),
		).toBeVisible();

		await user.click(submitButton("Adicionar 1 pessoa"));

		expect(await screen.findByText("1 convite enviado")).toBeVisible();
		expect(invitations.writes).toEqual([
			{ invitations: [{ email: LUCIA, role: "admin" }], projectIds: [] },
		]);
	});

	test("A9: a member in the admin's batch still needs a project, and only invites offer Admin", async () => {
		const { additions, invitations } = await openAddPeople();
		await invite(LUCIA);
		await choose("gui", "Guilherme Moura");
		await user.click(projectBox(CASA_MOINHOS.name));

		await user.click(roleButton("Guilherme Moura"));
		expect(roleChoices()).toEqual(["Gerente", "Assistente"]);
		await user.click(submitButton("Adicionar 2 pessoas"));

		expect(dialog().getByRole("alert")).toHaveTextContent(
			"Marque ao menos uma obra.",
		);
		expect(additions.writes).toEqual([]);
		expect(invitations.writes).toEqual([]);
	});

	test("A10: a half-typed e-mail asks to finish it, and Enter marks the field with the same sentence", async () => {
		await openAddPeople({ role: "manager" });

		await search("bruno.teixeira@gmail");

		expect(await searchNote(PARTIAL)).toBeVisible();
		await user.keyboard("{Enter}");
		expect(peopleField()).toHaveAttribute("aria-invalid", "true");
		expect(peopleField()).toHaveAccessibleDescription(PARTIAL);
		expect(chosenNames()).toEqual([]);
	});

	test("counts members and invites together: 30 rows go in both calls, and a 31st is refused before any call", async () => {
		const { additions, invitations } = await openAddPeople({
			people: twentyNinePeople,
		});
		for (const { name } of twentyNinePeople) {
			await choose(name, name);
		}
		await invite(BRUNO);
		expect(chosenNames()).toHaveLength(30);

		await invite(LUCIA);

		expect(chosenNames()).toHaveLength(30);
		expect(dialog().getByRole("alert")).toHaveTextContent(
			"Envie até 30 pessoas por vez.",
		);
		expect(additions.writes).toEqual([]);
		expect(invitations.writes).toEqual([]);

		await user.clear(peopleField());
		await user.click(submitButton("Adicionar 30 pessoas"));

		expect(
			await screen.findByText("29 pessoas adicionadas e 1 convite enviado"),
		).toBeVisible();
		expect(additions.writes[0]?.people).toHaveLength(29);
		expect(invitations.writes[0]?.invitations).toEqual([
			{ email: BRUNO, role: "assistant" },
		]);
	}, 30_000);
});
