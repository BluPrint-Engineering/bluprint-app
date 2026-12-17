import { screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import {
	menuButtons,
	openMenuOf,
	openTeam,
	rowNames,
	teamScreenApi,
} from "@/test/teamScreen";

afterEach(resetStubsAndToasts);

const menuLabels = () => menuButtons().map((button) => button.ariaLabel);

describe("who may change the Equipe", () => {
	test("gives the admin a menu on every manager and assistant, with the current role checked (E3)", async () => {
		await openTeam(teamScreenApi({ role: "admin" }).handler);

		expect(menuLabels()).toEqual(
			rowNames()
				.slice(0, 8)
				.map((name) => `Ações de ${name}`),
		);

		const menu = await openMenuOf("Paula Rocha");
		expect(
			menu.getByRole("menuitemradio", { name: "Assistente" }),
		).toBeChecked();
		expect(
			menu.getByRole("menuitemradio", { name: "Gerente" }),
		).not.toBeChecked();
		expect(
			menu.getByRole("menuitem", { name: "Remover da obra" }),
		).toBeVisible();
	});

	test("checks Gerente on a manager's menu", async () => {
		await openTeam(teamScreenApi({ role: "admin" }).handler);

		const menu = await openMenuOf("Rafael Souza");

		expect(menu.getByRole("menuitemradio", { name: "Gerente" })).toBeChecked();
	});

	test("leaves the admin rows without a menu, the viewer's own included", async () => {
		await openTeam(teamScreenApi({ role: "admin" }).handler);

		expect(
			screen.queryByRole("button", { name: "Ações de Ana Ribeiro" }),
		).toBeNull();
		expect(
			screen.queryByRole("button", { name: "Ações de Carla Mendes" }),
		).toBeNull();
	});

	test("gives the manager a menu only on assistants, holding only Remover da obra", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		expect(menuLabels()).toEqual([
			"Ações de Diego Ramos",
			"Ações de Juliana Castro",
			"Ações de Lucas Martins",
			"Ações de Marcos Vieira",
			"Ações de Paula Rocha",
			"Ações de Renata Dias",
			"Ações de Tiago Almeida",
		]);

		const menu = await openMenuOf("Paula Rocha");
		expect(menu.queryAllByRole("menuitemradio")).toHaveLength(0);
		expect(
			menu.getAllByRole("menuitem").map((item) => item.textContent),
		).toEqual(["Remover da obra"]);
	});

	test("lets the assistant only read the team (E5)", async () => {
		await openTeam(teamScreenApi({ role: "assistant" }).handler);

		expect(rowNames()).toHaveLength(10);
		expect(menuButtons()).toHaveLength(0);
	});

	test.each(["admin", "manager"] as const)(
		"shows no menu to the %s on a delivered project",
		async (role) => {
			await openTeam(teamScreenApi({ role, status: "delivered" }).handler);

			expect(rowNames().length).toBeGreaterThan(0);
			expect(menuButtons()).toHaveLength(0);
		},
	);
});
