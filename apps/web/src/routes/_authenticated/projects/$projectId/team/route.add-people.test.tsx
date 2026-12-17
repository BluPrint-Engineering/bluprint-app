import type { TeamAdditionPerson } from "@bluprint/shared";
import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	choose,
	chosenNames,
	dialog,
	openAddPeople,
	option,
	peopleField,
	projectBox,
	projectNames,
	resultTexts,
	search,
	searchNote,
	submitButton,
	user,
} from "@/test/addPeopleScreen";
import { project } from "@/test/projectsApi";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { CASA_MOINHOS, RESIDENCIAL_AURORA } from "@/test/teamAdditionsApi";
import { memberOf } from "@/test/teamApi";
import { setViewport } from "@/test/viewport";

afterEach(resetStubsAndToasts);

const roleButton = (name: string) =>
	dialog().getByRole("button", { name: new RegExp(`^Papel de ${name}:`) });

const FIRST_NAMES = [
	"Ana",
	"Bruno",
	"Carlos",
	"Daniela",
	"Eduardo",
	"Fernanda",
	"Gustavo",
	"Helena",
];
const SURNAMES = ["Silva", "Santos", "Oliveira", "Pereira"];

const ALAMEDA_DAS_FLORES = { id: project(44).id, name: "Alameda das Flores" };

const thirtyOnePeople: TeamAdditionPerson[] = FIRST_NAMES.flatMap((first) =>
	SURNAMES.map((last) => ({
		...memberOf(`${first} ${last} Lima`, "assistant"),
		role: "assistant" as const,
	})),
).slice(0, 31);

describe("add people: the form opened from the Equipe (issue #462)", () => {
	test("A1: opens with the Equipe's project already marked at the top of the list and nothing to send", async () => {
		await openAddPeople({
			projects: [ALAMEDA_DAS_FLORES, CASA_MOINHOS, RESIDENCIAL_AURORA],
		});

		expect(projectNames()).toEqual([
			"Casa Moinhos",
			"Alameda das Flores",
			"Residencial Aurora",
		]);
		expect(projectBox("Casa Moinhos")).toBeChecked();
		expect(projectBox("Alameda das Flores")).not.toBeChecked();
		expect(projectBox("Residencial Aurora")).not.toBeChecked();
		expect(peopleField()).toHaveFocus();
		expect(submitButton("Adicionar pessoas")).toBeDisabled();
	});

	test("A2: searches from the second letter and shows each person's initials, name and default role", async () => {
		const { additions } = await openAddPeople();
		vi.useFakeTimers({
			shouldAdvanceTime: true,
			toFake: ["setTimeout", "clearTimeout"],
		});
		try {
			await user.type(peopleField(), "g");
			await act(() => vi.advanceTimersByTimeAsync(1000));
			expect(dialog().queryByRole("listbox")).toBeNull();
			expect(additions.searches).toEqual([]);
		} finally {
			vi.useRealTimers();
		}

		await user.type(peopleField(), "ui");

		expect(await resultTexts()).toEqual(["GMGuilherme MouraAssistente"]);
		expect(additions.searches).toEqual(["gui"]);
	});

	test("A3: dims whoever is already on every marked project as Já na obra and leaves them out of the list", async () => {
		await openAddPeople();

		await search("pau");
		const paula = await option("Paula Rocha");
		expect(paula).toHaveAttribute("aria-disabled", "true");
		expect(paula).toHaveTextContent("Já na obra");
		await user.click(paula);
		expect(chosenNames()).toEqual([]);

		await user.click(projectBox(RESIDENCIAL_AURORA.name));
		await search("pau");
		expect(await option("Paula Rocha")).not.toHaveAttribute("aria-disabled");
		await search("tia");
		await waitFor(async () =>
			expect(await option("Tiago Almeida")).toHaveTextContent("Já na obra"),
		);
	});

	test("A3: marks nobody Já na obra while no project is marked", async () => {
		await openAddPeople();

		await user.click(projectBox("Casa Moinhos"));
		await search("pau");

		const paula = await option("Paula Rocha");
		expect(paula).not.toHaveAttribute("aria-disabled");
		expect(paula).toHaveTextContent("Assistente");
	});

	test("dims an admin as Admin and never offers the viewer", async () => {
		await openAddPeople();

		await search("carla");
		const carla = await option("Carla Mendes");
		expect(carla).toHaveAttribute("aria-disabled", "true");
		expect(carla).toHaveTextContent("Admin");
		await user.click(carla);
		expect(chosenNames()).toEqual([]);

		await search("ribeiro");
		expect(await searchNote("Ninguém com esse nome")).toBeVisible();
	});

	test("A5: says the search only shows the organization's people when nobody matches", async () => {
		await openAddPeople();

		await search("joão");

		const nobody = await searchNote("Ninguém com esse nome");
		expect(nobody).toHaveTextContent(
			"A busca só mostra quem é da construtora.",
		);
		expect(dialog().queryByRole("listbox")).toBeNull();
	});

	test("A7: lists each chosen person with their default role, and Tirar takes one out", async () => {
		await openAddPeople();

		await choose("gui", "Guilherme Moura");
		expect(peopleField()).toHaveValue("");
		await choose("mar", "Marina Costa");

		expect(chosenNames()).toEqual(["Guilherme Moura", "Marina Costa"]);
		expect(roleButton("Guilherme Moura")).toHaveTextContent("Assistente");
		expect(roleButton("Marina Costa")).toHaveTextContent("Gerente");
		expect(submitButton("Adicionar 2 pessoas")).toBeEnabled();

		await user.click(
			dialog().getByRole("button", { name: "Tirar Guilherme Moura" }),
		);
		expect(chosenNames()).toEqual(["Marina Costa"]);
		expect(submitButton("Adicionar 1 pessoa")).toBeEnabled();
	});

	test.each(["desktop", "phone"] as const)(
		"Esc closes only the open search list on the %s, then a second Esc closes the form",
		async (viewport) => {
			setViewport(viewport);
			await openAddPeople();
			await choose("gui", "Guilherme Moura");
			await search("mar");
			await option("Marina Costa");

			await user.keyboard("{Escape}");

			expect(dialog().queryByRole("listbox")).toBeNull();
			expect(chosenNames()).toEqual(["Guilherme Moura"]);
			expect(peopleField()).toHaveFocus();

			await user.keyboard("{Escape}");

			await waitFor(() =>
				expect(
					screen.queryByRole("dialog", { name: "Adicionar pessoas" }),
				).toBeNull(),
			);
		},
	);

	test("A8: switches a role with one touch in the row and sends the switched role", async () => {
		const { additions } = await openAddPeople();
		await choose("gui", "Guilherme Moura");
		await choose("mar", "Marina Costa");

		await user.click(roleButton("Marina Costa"));
		const roles = within(
			dialog().getByRole("radiogroup", { name: "Papel de Marina Costa" }),
		);
		expect(roles.getByRole("radio", { name: "Gerente" })).toBeChecked();
		await user.click(roles.getByRole("radio", { name: "Assistente" }));

		expect(
			dialog().queryByRole("radiogroup", { name: "Papel de Marina Costa" }),
		).toBeNull();
		expect(roleButton("Marina Costa")).toHaveTextContent("Assistente");

		await user.click(submitButton("Adicionar 2 pessoas"));
		await screen.findByText("2 pessoas adicionadas");
		expect(additions.writes).toEqual([
			{
				people: [
					{ userId: "guilherme-moura", role: "assistant" },
					{ userId: "marina-costa", role: "assistant" },
				],
				projectIds: [CASA_MOINHOS.id],
			},
		]);
	});

	test("refuses the thirty-first person with Envie até 30 pessoas por vez.", async () => {
		await openAddPeople({ people: thirtyOnePeople });

		for (const { name } of thirtyOnePeople.slice(0, 30)) {
			await choose(name, name);
		}
		expect(chosenNames()).toHaveLength(30);

		const last = thirtyOnePeople[30]?.name ?? "";
		await choose(last, last);

		expect(chosenNames()).toHaveLength(30);
		expect(dialog().getByRole("alert")).toHaveTextContent(
			"Envie até 30 pessoas por vez.",
		);
		expect(peopleField()).toHaveValue(last);
	}, 30_000);
});
