import {
	PERSON_IS_ADMIN,
	type Person,
	PROJECT_DELIVERED,
} from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	failure,
	GUILHERME,
	openPeople,
	personPath,
	pick,
	rowOf,
	SAVE_FAILED,
	user,
} from "@/test/peopleApi";
import { problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const AURORA_MENU = "Ações de Guilherme Araújo em Edifício Aurora";
const JARDINS_MENU = "Ações de Guilherme Araújo em Residencial Jardins";

const roleOption = (name: string) =>
	within(screen.getByRole("radiogroup", { name: "Papel padrão" })).getByRole(
		"radio",
		{ name },
	);

async function openGuilherme(options: Parameters<typeof openPeople>[1] = {}) {
	const opened = openPeople(personPath(GUILHERME), options);
	await screen.findByRole("radiogroup", { name: "Papel padrão" });
	return opened;
}

describe("person page roles", () => {
	afterEach(resetStubsAndToasts);

	test("changes the default role with one tap and confirms it (D2)", async () => {
		const { writes } = await openGuilherme({ viewport: "phone" });

		await user.click(roleOption("Assistente"));

		expect(
			await screen.findByText("Papel padrão de Guilherme: Assistente"),
		).toBeVisible();
		expect(roleOption("Assistente")).toBeChecked();
		expect(writes()).toEqual([
			{
				method: "PATCH",
				path: `/api/organization/people/${GUILHERME}`,
				body: { role: "assistant" },
			},
		]);
	});

	test("puts the default role back and says so when saving fails (D2)", async () => {
		await openGuilherme({
			answer: ({ method }) => (method === "PATCH" ? failure() : undefined),
		});

		await user.click(roleOption("Assistente"));

		expect(await screen.findByText(SAVE_FAILED)).toBeVisible();
		expect(roleOption("Gerente")).toBeChecked();
		expect(roleOption("Assistente")).not.toBeChecked();
	});

	test("reads the person again when someone made them admin meanwhile (D2)", async () => {
		const opened = await openGuilherme({
			answer: ({ method }) => {
				if (method !== "PATCH") return undefined;
				const index = opened.people.findIndex(
					({ userId }) => userId === GUILHERME,
				);
				opened.people[index] = {
					...(opened.people[index] as Person),
					role: "admin",
					projects: [],
				};
				return problem(409, PERSON_IS_ADMIN);
			},
		});

		await user.click(roleOption("Assistente"));

		expect(
			await screen.findByText("Os dados mudaram. Confira a página."),
		).toBeVisible();
		await waitFor(() => {
			expect(
				screen.queryByRole("radiogroup", { name: "Papel padrão" }),
			).not.toBeInTheDocument();
		});
		expect(screen.getByText("Todas as obras")).toBeInTheDocument();
	});

	test("changes the role on one project from its menu (D3)", async () => {
		const { writes } = await openGuilherme();

		await pick(JARDINS_MENU, "Gerente");

		expect(
			await screen.findByText(
				"Guilherme agora é Gerente em Residencial Jardins",
			),
		).toBeVisible();
		expect(
			within(rowOf("Residencial Jardins")).getByText("Gerente"),
		).toBeInTheDocument();
		expect(writes()).toEqual([
			{
				method: "PUT",
				path: expect.stringMatching(
					new RegExp(`^/api/projects/[^/]+/team/${GUILHERME}$`),
				),
				body: { role: "manager" },
			},
		]);
	});

	test("removes the person from a project and brings them back with the role they had on Desfazer (D3)", async () => {
		const { writes } = await openGuilherme();
		const auroraPath = (method: string) =>
			writes().find((call) => call.method === method)?.path;

		await pick(AURORA_MENU, "Remover da obra");

		expect(
			await screen.findByText("Guilherme Araújo saiu de Edifício Aurora"),
		).toBeVisible();
		await waitFor(() => {
			expect(screen.queryByText("Edifício Aurora")).not.toBeInTheDocument();
		});
		expect(screen.getByText("2 obras")).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Desfazer" }));

		await waitFor(() => {
			expect(
				within(rowOf("Edifício Aurora")).getByText("Gerente"),
			).toBeInTheDocument();
		});
		expect(writes().map(({ method, body }) => ({ method, body }))).toEqual([
			{ method: "DELETE", body: undefined },
			{ method: "PUT", body: { role: "manager" } },
		]);
		expect(auroraPath("PUT")).toBe(auroraPath("DELETE"));
		expect(
			within(screen.getByRole("region", { name: "Obras" }))
				.getAllByRole("listitem")
				.map((row) => row.textContent),
		).toEqual([
			"Edifício AuroraGerente",
			"Residencial JardinsAssistente",
			"Torre AtlânticaGerente · Entregue",
		]);
	});

	test("says the project was delivered when its team no longer changes (D3)", async () => {
		await openGuilherme({
			answer: ({ method }) =>
				method === "PUT" ? problem(409, PROJECT_DELIVERED) : undefined,
		});

		await pick(JARDINS_MENU, "Gerente");

		expect(await screen.findByText("Esta obra já foi entregue.")).toBeVisible();
		expect(
			within(rowOf("Residencial Jardins")).getByText("Assistente"),
		).toBeInTheDocument();
	});

	test("puts the project back and says so when the connection drops on the removal (D3)", async () => {
		let offline = false;
		await openGuilherme({
			answer: ({ method }) => {
				if (method === "DELETE") offline = true;
				return offline ? failure() : undefined;
			},
		});

		await pick(AURORA_MENU, "Remover da obra");

		expect(await screen.findByText(SAVE_FAILED)).toBeVisible();
		expect(
			within(rowOf("Edifício Aurora")).getByText("Gerente"),
		).toBeInTheDocument();
		expect(screen.getByText("3 obras")).toBeInTheDocument();
	});
});
