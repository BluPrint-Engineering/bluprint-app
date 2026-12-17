import type { ProjectTeam } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { OBRA, OBRA_PATH, projectApi } from "@/test/projectHome";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { combine } from "@/test/structureApi/combine";
import { adminOf, memberOf, teamOf, teamServer } from "@/test/teamApi";

afterEach(resetStubsAndToasts);

function openHome(team: ApiHandler, path = OBRA_PATH) {
	stubApi(signedIn, { api: combine(projectApi(OBRA), team) });
	return renderAt(path);
}

const withTeam = (team: ProjectTeam) => teamServer(OBRA.id, team).handler;

const teamEntry = () => screen.findByRole("link", { name: /^Equipe: / });

const facesOf = (entry: HTMLElement) =>
	[...entry.querySelectorAll('[data-slot="avatar-fallback"]')].map(
		(face) => face.textContent,
	);

const extraOf = (entry: HTMLElement) =>
	entry.textContent?.match(/\+\d+/)?.[0] ?? null;

describe("the team beside the status on the project home (E1)", () => {
	test("shows two faces and Equipe, with no +N, for two people", async () => {
		openHome(
			withTeam(
				teamOf([memberOf("Rafael Souza", "manager")], [adminOf("Ana Ribeiro")]),
			),
		);

		const entry = await teamEntry();

		expect(entry).toHaveAccessibleName("Equipe: 2 pessoas");
		expect(entry).toHaveTextContent(/Equipe$/);
		expect(facesOf(entry)).toEqual(["RS", "AR"]);
		expect(extraOf(entry)).toBeNull();
	});

	test("shows three faces and no +N for three people", async () => {
		openHome(
			withTeam(
				teamOf(
					[
						memberOf("Rafael Souza", "manager"),
						memberOf("Paula Rocha", "assistant"),
					],
					[adminOf("Ana Ribeiro")],
				),
			),
		);

		const entry = await teamEntry();

		expect(facesOf(entry)).toEqual(["RS", "PR", "AR"]);
		expect(extraOf(entry)).toBeNull();
	});

	test("puts managers first, then assistants, and counts the admins in +N for five people", async () => {
		openHome(
			withTeam(
				teamOf(
					[
						memberOf("Tiago Almeida", "assistant"),
						memberOf("Rafael Souza", "manager"),
						memberOf("Paula Rocha", "assistant"),
					],
					[adminOf("Ana Ribeiro"), adminOf("Carla Mendes")],
				),
			),
		);

		const entry = await teamEntry();

		expect(entry).toHaveAccessibleName("Equipe: 5 pessoas");
		expect(facesOf(entry)).toEqual(["RS", "PR", "TA"]);
		expect(extraOf(entry)).toBe("+2");
	});

	test("opens the Equipe screen on a tap", async () => {
		const { router } = openHome(
			withTeam(
				teamOf([memberOf("Rafael Souza", "manager")], [adminOf("Ana Ribeiro")]),
			),
		);

		await userEvent.click(await teamEntry());

		await waitFor(() =>
			expect(router.state.location.pathname).toBe(`${OBRA_PATH}/team`),
		);
		expect(
			await screen.findByRole("region", { name: "Na obra" }),
		).toBeVisible();
	});

	test("opens the home without faces when the team read fails", async () => {
		let reads = 0;
		const failing: ApiHandler = (url) => {
			if (url.pathname !== `/api${OBRA_PATH}/team`) return undefined;
			reads += 1;
			return json({}, 500);
		};
		openHome(failing);

		expect(
			await screen.findByRole("link", { name: "Montar estrutura" }),
		).toBeVisible();
		await waitFor(() => expect(reads).toBe(4));
		expect(
			screen.getByRole("heading", { level: 1, name: OBRA.name }),
		).toBeVisible();
		expect(screen.queryByRole("link", { name: /^Equipe/ })).toBeNull();
		expect(screen.queryByText(/carregar a equipe/)).toBeNull();
	});

	test("leaves the faces off Configuração da obra", async () => {
		openHome(
			withTeam(
				teamOf([memberOf("Rafael Souza", "manager")], [adminOf("Ana Ribeiro")]),
			),
			`${OBRA_PATH}/configuration`,
		);

		await screen.findByRole("heading", { level: 1, name: OBRA.name });

		expect(screen.queryByRole("link", { name: /^Equipe/ })).toBeNull();
	});
});
