import {
	PERSON_IS_ADMIN,
	PERSON_NOT_FOUND,
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
} from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	choose,
	chosenNames,
	dialog,
	openAddPeople,
	peopleField,
	projectBox,
	submitButton,
	user,
} from "@/test/addPeopleScreen";
import { problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import type { Reply } from "@/test/structureApi/tree";
import { CASA_MOINHOS, RESIDENCIAL_AURORA } from "@/test/teamAdditionsApi";
import { rowNames } from "@/test/teamScreen";

afterEach(resetStubsAndToasts);

const firstAttempt =
	(reply: () => Reply) =>
	(_write: unknown, attempt: number): Reply | undefined =>
		attempt === 1 ? reply() : undefined;

async function chooseGuilhermeAndBruno() {
	await choose("gui", "Guilherme Moura");
	await choose("bru", "Bruno Teixeira");
}

describe("add people: sending the form (issue #462)", () => {
	test("A11: shows Marque ao menos uma obra. on the project list and sends nothing", async () => {
		const { additions } = await openAddPeople();
		await chooseGuilhermeAndBruno();
		await user.click(projectBox(CASA_MOINHOS.name));

		await user.click(submitButton("Adicionar 2 pessoas"));

		expect(dialog().getByRole("alert")).toHaveTextContent(
			"Marque ao menos uma obra.",
		);
		expect(
			dialog().getByRole("list", { name: "Obras" }),
		).toHaveAccessibleDescription("Marque ao menos uma obra.");
		expect(additions.writes).toEqual([]);

		await user.click(projectBox(RESIDENCIAL_AURORA.name));
		expect(dialog().queryByRole("alert")).toBeNull();
	});

	test("A12: shows Adicionando… and locks the form while the server answers", async () => {
		await openAddPeople({ answer: () => new Promise<Response>(() => {}) });
		await chooseGuilhermeAndBruno();

		await user.click(submitButton("Adicionar 2 pessoas"));

		expect(
			await dialog().findByRole("button", { name: "Adicionando…" }),
		).toBeDisabled();
		expect(dialog().getByRole("button", { name: "Cancelar" })).toBeDisabled();
		expect(peopleField()).toHaveAttribute("readonly");
		expect(projectBox(CASA_MOINHOS.name)).toBeDisabled();
		expect(
			dialog().getByRole("button", { name: "Tirar Guilherme Moura" }),
		).toBeDisabled();
		expect(
			dialog().getByRole("button", { name: /^Papel de Guilherme Moura/ }),
		).toBeDisabled();
	});

	test("A13: keeps the form as it was with Não foi possível adicionar, and Tentar de novo sends it again", async () => {
		const { additions } = await openAddPeople({
			answer: firstAttempt(() =>
				Promise.reject(new TypeError("Failed to fetch")),
			),
		});
		await chooseGuilhermeAndBruno();
		await user.click(projectBox(RESIDENCIAL_AURORA.name));

		await user.click(submitButton("Adicionar 2 pessoas"));

		const alert = await dialog().findByRole("alert");
		expect(alert).toHaveTextContent("Não foi possível adicionar");
		expect(alert).toHaveTextContent("Confira sua conexão e tente de novo.");
		expect(chosenNames()).toEqual(["Guilherme Moura", "Bruno Teixeira"]);
		expect(projectBox(CASA_MOINHOS.name)).toBeChecked();
		expect(projectBox(RESIDENCIAL_AURORA.name)).toBeChecked();

		await user.click(submitButton("Tentar de novo"));

		expect(await screen.findByText("2 pessoas adicionadas")).toBeVisible();
		expect(additions.writes).toHaveLength(2);
		expect(additions.writes[1]).toEqual(additions.writes[0]);
	});

	test.each([
		[
			409,
			PROJECT_DELIVERED,
			"Uma das obras já foi entregue. Atualize a lista de obras.",
			true,
		],
		[
			404,
			PROJECT_NOT_FOUND,
			"Uma das obras não existe mais. Atualize a lista de obras.",
			true,
		],
		[
			404,
			PERSON_NOT_FOUND,
			"Uma das pessoas não está mais na construtora.",
			false,
		],
		[
			409,
			PERSON_IS_ADMIN,
			"Uma das pessoas agora é admin e já está em todas as obras.",
			false,
		],
		[
			403,
			"FORBIDDEN",
			"Você não pode mais adicionar pessoas a estas obras.",
			true,
		],
	])(
		"answers %i %s with its own phrase, keeps the form open without Tentar de novo",
		async (status, code, phrase, rereadsProjects) => {
			const { additions } = await openAddPeople({
				answer: firstAttempt(() => problem(status, code)),
			});
			await chooseGuilhermeAndBruno();
			const readsBefore = additions.projectReads.count;

			await user.click(submitButton("Adicionar 2 pessoas"));

			const alert = await dialog().findByRole("alert");
			expect(alert).toHaveTextContent("Não foi possível adicionar");
			expect(alert).toHaveTextContent(phrase);
			expect(
				dialog().queryByRole("button", { name: "Tentar de novo" }),
			).toBeNull();
			expect(submitButton("Adicionar 2 pessoas")).toBeEnabled();
			expect(chosenNames()).toEqual(["Guilherme Moura", "Bruno Teixeira"]);
			if (rereadsProjects) {
				await waitFor(() =>
					expect(additions.projectReads.count).toBe(readsBefore + 1),
				);
			} else {
				expect(additions.projectReads.count).toBe(readsBefore);
			}
		},
	);

	test("A14: closes, confirms 2 pessoas adicionadas and reloads the Equipe with both", async () => {
		const { additions } = await openAddPeople();
		await chooseGuilhermeAndBruno();
		await user.click(projectBox(RESIDENCIAL_AURORA.name));

		await user.click(submitButton("Adicionar 2 pessoas"));

		expect(await screen.findByText("2 pessoas adicionadas")).toBeVisible();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Adicionar pessoas" }),
			).toBeNull(),
		);
		await waitFor(() =>
			expect(rowNames()).toEqual(
				expect.arrayContaining(["Guilherme Moura", "Bruno Teixeira"]),
			),
		);
		expect(additions.writes).toEqual([
			{
				people: [
					{ userId: "guilherme-moura", role: "assistant" },
					{ userId: "bruno-teixeira", role: "assistant" },
				],
				projectIds: [CASA_MOINHOS.id, RESIDENCIAL_AURORA.id],
			},
		]);
		expect(
			screen.getByRole("button", { name: "Adicionar pessoas" }),
		).toHaveFocus();
	});

	test("takes an already_member answer as done, not as an error", async () => {
		await openAddPeople();
		await user.click(projectBox(CASA_MOINHOS.name));
		await user.click(projectBox(RESIDENCIAL_AURORA.name));
		await choose("pau", "Paula Rocha");
		await user.click(projectBox(CASA_MOINHOS.name));

		await user.click(submitButton("Adicionar 1 pessoa"));

		expect(await screen.findByText("1 pessoa adicionada")).toBeVisible();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Adicionar pessoas" }),
			).toBeNull(),
		);
		expect(screen.queryByText("Não foi possível adicionar")).toBeNull();
	});
});
