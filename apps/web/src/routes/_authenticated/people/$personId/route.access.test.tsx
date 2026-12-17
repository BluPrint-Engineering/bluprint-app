import type { DefaultRole } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	failure,
	GUILHERME,
	JULIA,
	openPeople,
	personPath,
	SAVE_FAILED,
	user,
} from "@/test/peopleApi";
import { json, organization, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

async function openPerson(
	userId: string,
	options: Parameters<typeof openPeople>[1] = {},
) {
	const opened = openPeople(personPath(userId), options);
	await screen.findByRole("region", { name: "Acesso" });
	return opened;
}

const points = (dialog: HTMLElement) =>
	within(dialog)
		.getAllByRole("listitem")
		.map((point) => point.textContent);

describe("person page access", () => {
	afterEach(resetStubsAndToasts);

	test("asks before making the person admin and turns the page into an admin's (D4)", async () => {
		const { writes } = await openPerson(GUILHERME, { viewport: "phone" });

		await user.click(screen.getByRole("button", { name: "Tornar admin" }));
		const dialog = await screen.findByRole("alertdialog", {
			name: "Tornar Guilherme Araújo admin?",
		});
		expect(points(dialog)).toEqual([
			"Vê e muda todas as obras",
			"Adiciona e remove pessoas",
			"Cria obras",
		]);
		await user.click(
			within(dialog).getByRole("button", { name: "Tornar admin" }),
		);

		expect(
			await screen.findByText("Guilherme Araújo agora é admin"),
		).toBeVisible();
		expect(writes()).toEqual([
			{
				method: "PATCH",
				path: `/api/organization/people/${GUILHERME}`,
				body: { role: "admin" },
			},
		]);
		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		});
		expect(
			screen.queryByRole("radiogroup", { name: "Papel padrão" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Tornar admin" }),
		).not.toBeInTheDocument();
		expect(screen.getByText("Todas as obras")).toBeInTheDocument();
	});

	test("changes nothing when the admin question is cancelled (D4)", async () => {
		const { writes } = await openPerson(GUILHERME);

		await user.click(screen.getByRole("button", { name: "Tornar admin" }));
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		});
		expect(writes()).toEqual([]);
		expect(
			screen.getByRole("radiogroup", { name: "Papel padrão" }),
		).toBeVisible();
	});

	test.each([
		["desktop", "Tornar admin"],
		["phone", "Remover da construtora"],
	] as const)(
		"gives the focus back to the button that opened the question on the %s",
		async (viewport, opener) => {
			await openPerson(GUILHERME, { viewport });

			await user.click(screen.getByRole("button", { name: opener }));
			const dialog = await screen.findByRole("alertdialog");
			await user.click(
				within(dialog).getByRole("button", { name: "Cancelar" }),
			);

			await waitFor(() => {
				expect(screen.getByRole("button", { name: opener })).toHaveFocus();
			});
		},
	);

	test("asks before removing, counting the projects the person leaves (D5)", async () => {
		await openPerson(GUILHERME);

		await user.click(
			screen.getByRole("button", { name: "Remover da construtora" }),
		);

		const dialog = await screen.findByRole("alertdialog", {
			name: "Remover Guilherme Araújo da construtora?",
		});
		expect(points(dialog)).toEqual([
			"Sai de 3 obras",
			"Perde o acesso ao BluPrint",
			"O que fez continua no histórico",
		]);
	});

	test("says a person on no project leaves none (D5)", async () => {
		await openPerson(JULIA, { viewport: "phone" });

		await user.click(
			screen.getByRole("button", { name: "Remover da construtora" }),
		);

		const dialog = await screen.findByRole("alertdialog", {
			name: "Remover Júlia Pereira da construtora?",
		});
		expect(points(dialog)[0]).toBe("Não está em nenhuma obra");
	});

	test("goes back to the list without the person once removed (D6)", async () => {
		const { router, writes } = await openPerson(GUILHERME);

		await user.click(
			screen.getByRole("button", { name: "Remover da construtora" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Remover" }));

		expect(
			await screen.findByText("Guilherme Araújo saiu da construtora"),
		).toBeVisible();
		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/people");
		});
		const list = await screen.findByRole("region", { name: "Na construtora" });
		expect(within(list).getByText("4 pessoas")).toBeInTheDocument();
		expect(
			within(list).queryByText("Guilherme Araújo"),
		).not.toBeInTheDocument();
		expect(writes()).toEqual([
			{
				method: "DELETE",
				path: `/api/organization/people/${GUILHERME}`,
				body: undefined,
			},
		]);
	});

	test("keeps the person and says so when the removal fails", async () => {
		const { router } = await openPerson(GUILHERME, {
			answer: ({ method }) => (method === "DELETE" ? failure() : undefined),
		});

		await user.click(
			screen.getByRole("button", { name: "Remover da construtora" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Remover" }));

		expect(await screen.findByText(SAVE_FAILED)).toBeVisible();
		expect(router.state.location.pathname).toBe(personPath(GUILHERME));
		expect(
			screen.getByRole("heading", { level: 1, name: "Guilherme Araújo" }),
		).toBeVisible();
	});

	test("leaves Pessoas when the viewer is no longer an admin (403)", async () => {
		let role: DefaultRole = "admin";
		const { router } = await openPerson(GUILHERME, {
			answer: ({ method }) => {
				if (method !== "DELETE") return undefined;
				role = "manager";
				return problem(403, "FORBIDDEN");
			},
			api: (url) =>
				url.pathname === "/api/organization"
					? json({ ...organization, role })
					: undefined,
		});

		await user.click(
			screen.getByRole("button", { name: "Remover da construtora" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Remover" }));

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/projects");
		});
		expect(
			screen.queryByRole("heading", { name: "Guilherme Araújo" }),
		).not.toBeInTheDocument();
	});
});
