import {
	PERSON_IS_ADMIN,
	PERSON_NOT_FOUND,
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	TEAM_MEMBER_NOT_FOUND,
} from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { json, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { combine } from "@/test/structureApi/combine";
import type { Reply } from "@/test/structureApi/tree";
import {
	adminOf,
	casaMoinhosTeam,
	memberOf,
	type TeamWrite,
	teamOf,
} from "@/test/teamApi";
import {
	casaMoinhos,
	chooseFromMenu,
	holdReadsAfterAWrite,
	menuButtons,
	openTeam,
	rowNames,
	rowOf,
	teamScreenApi,
} from "@/test/teamScreen";

afterEach(resetStubsAndToasts);

const SAVE_FAILED =
	"Não foi possível salvar. Confira sua conexão e tente de novo.";

const failing =
	(method: string, reply: () => Reply) =>
	(write: TeamWrite): Reply | undefined =>
		write.method === method ? reply() : undefined;

describe("when the server refuses a change", () => {
	test("brings a removed row back and asks to check the connection when the network drops", async () => {
		const everyone = casaMoinhosTeam("admin");
		const { handler } = teamScreenApi({
			role: "admin",
			answer: failing("DELETE", () =>
				Promise.reject(new TypeError("Failed to fetch")),
			),
		});
		await openTeam(handler);

		await chooseFromMenu("Paula Rocha", "Remover da obra");

		expect(await screen.findByText(SAVE_FAILED)).toBeVisible();
		await waitFor(() =>
			expect(rowNames()).toEqual(
				[...everyone.members, ...everyone.admins].map(({ name }) => name),
			),
		);
		expect(screen.queryByText("Paula saiu da obra")).toBeNull();
	});

	test("puts the old role back and asks to check the connection when the server fails", async () => {
		const { handler } = teamScreenApi({
			role: "admin",
			answer: failing("PUT", () => json({}, 500)),
		});
		await openTeam(handler);

		await chooseFromMenu("Paula Rocha", "Gerente");

		expect(await screen.findByText(SAVE_FAILED)).toBeVisible();
		expect(rowOf("Paula Rocha").getByText("Assistente")).toBeVisible();
		expect(screen.queryByText("Paula agora é Gerente nesta obra")).toBeNull();
	});

	test("warns at once, without waiting for the team to be read again", async () => {
		const { handler, server } = teamScreenApi({
			role: "admin",
			answer: failing("PUT", () => json({}, 500)),
		});
		await openTeam(combine(holdReadsAfterAWrite(server.writes), handler));

		await chooseFromMenu("Paula Rocha", "Gerente");

		expect(await screen.findByText(SAVE_FAILED)).toBeVisible();
		expect(rowOf("Paula Rocha").getByText("Assistente")).toBeVisible();
	});

	test("says Você não pode mais mudar esta equipe. when the viewer lost the right", async () => {
		const { handler } = teamScreenApi({
			role: "admin",
			answer: failing("PUT", () => problem(403, "FORBIDDEN")),
		});
		await openTeam(handler);

		await chooseFromMenu("Paula Rocha", "Gerente");

		expect(
			await screen.findByText("Você não pode mais mudar esta equipe."),
		).toBeVisible();
		expect(rowOf("Paula Rocha").getByText("Assistente")).toBeVisible();
	});

	test("says Esta obra já foi entregue. and turns the screen read-only", async () => {
		let status: "active" | "delivered" = "active";
		const { handler } = teamScreenApi({
			role: "admin",
			summary: () => json(casaMoinhos("admin", status)),
			answer: failing("DELETE", () => {
				status = "delivered";
				return problem(409, PROJECT_DELIVERED);
			}),
		});
		await openTeam(handler);

		await chooseFromMenu("Paula Rocha", "Remover da obra");

		expect(await screen.findByText("Esta obra já foi entregue.")).toBeVisible();
		await waitFor(() => expect(menuButtons()).toHaveLength(0));
		expect(rowNames()).toContain("Paula Rocha");
	});

	test.each([
		[404, PERSON_NOT_FOUND],
		[404, TEAM_MEMBER_NOT_FOUND],
		[409, PERSON_IS_ADMIN],
	])(
		"reads the team again on %i %s and asks to check the list",
		async (code, name) => {
			const changed = teamOf(
				[
					memberOf("Rafael Souza", "manager"),
					memberOf("Tiago Almeida", "assistant"),
				],
				[adminOf("Ana Ribeiro"), adminOf("Paula Rocha")],
			);
			const api = teamScreenApi({
				role: "admin",
				answer: failing("PUT", () => {
					api.server.replace(changed);
					return problem(code, name);
				}),
			});
			await openTeam(api.handler);

			await chooseFromMenu("Paula Rocha", "Gerente");

			expect(
				await screen.findByText("A equipe mudou. Confira a lista."),
			).toBeVisible();
			await waitFor(() =>
				expect(rowNames()).toEqual([
					"Rafael Souza",
					"Tiago Almeida",
					"Ana Ribeiro",
					"Paula Rocha",
				]),
			);
			expect(
				rowOf("Paula Rocha").getByText("Admin · todas as obras"),
			).toBeVisible();
		},
	);

	test("shows Obra não encontrada when the project is gone", async () => {
		let gone = false;
		const { handler } = teamScreenApi({
			role: "admin",
			summary: () =>
				gone ? problem(404, PROJECT_NOT_FOUND) : json(casaMoinhos("admin")),
			answer: failing("DELETE", () => {
				gone = true;
				return problem(404, PROJECT_NOT_FOUND);
			}),
		});
		await openTeam(handler);

		await chooseFromMenu("Paula Rocha", "Remover da obra");

		expect(
			await screen.findByRole("heading", { name: "Obra não encontrada" }),
		).toBeVisible();
		expect(screen.queryByText(SAVE_FAILED)).toBeNull();
	});

	test("keeps the person off the list and says why when Desfazer fails", async () => {
		const { handler } = teamScreenApi({
			role: "admin",
			answer: failing("PUT", () => problem(403, "FORBIDDEN")),
		});
		await openTeam(handler);
		await chooseFromMenu("Paula Rocha", "Remover da obra");
		await screen.findByText("Paula saiu da obra");

		await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));

		expect(
			await screen.findByText("Você não pode mais mudar esta equipe."),
		).toBeVisible();
		expect(rowNames()).not.toContain("Paula Rocha");
	});
});
