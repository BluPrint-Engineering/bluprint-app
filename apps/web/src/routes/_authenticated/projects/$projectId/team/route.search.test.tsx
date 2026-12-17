import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { adminOf, memberOf, teamOf } from "@/test/teamApi";
import {
	filter,
	onProject,
	openTeam,
	rowNames,
	teamScreenApi,
} from "@/test/teamScreen";

afterEach(resetStubsAndToasts);

const searchBox = () =>
	screen.getByRole("textbox", { name: "Buscar por nome" });

describe("searching the Equipe by name (E2b)", () => {
	test("keeps only the names holding mar, while the filter still counts the whole team", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		await userEvent.type(searchBox(), "mar");

		expect(rowNames()).toEqual(["Lucas Martins", "Marcos Vieira"]);
		expect(onProject().getByText("2 pessoas")).toBeInTheDocument();
		expect(filter(/^Todos/)).toHaveAccessibleName("Todos, 9");
		expect(filter(/^Assistente/)).toHaveAccessibleName("Assistente, 7");
	});

	test("ignores accents and case on both sides", async () => {
		const team = teamOf(
			[memberOf("João Pedro", "manager"), memberOf("Joana Lima", "assistant")],
			[adminOf("Carla Mendes")],
		);
		await openTeam(teamScreenApi({ role: "manager", team }).handler);

		await userEvent.type(searchBox(), "JOÃO");
		expect(rowNames()).toEqual(["João Pedro"]);

		await userEvent.clear(searchBox());
		await userEvent.type(searchBox(), "joao");
		expect(rowNames()).toEqual(["João Pedro"]);
	});

	test("says Ninguém com esse nome. when no name matches, and brings everyone back on Limpar busca", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		await userEvent.type(searchBox(), "zé");

		expect(onProject().queryAllByRole("listitem")).toHaveLength(0);
		expect(onProject().getByText("Ninguém com esse nome.")).toBeVisible();

		await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }));
		expect(rowNames()).toHaveLength(9);
	});
});

describe("filtering the Equipe by role (E2c)", () => {
	test("shows only the managers under Gerente, leaving the admins to Todos", async () => {
		await openTeam(teamScreenApi({ role: "admin" }).handler);

		await userEvent.click(filter(/^Gerente/));

		expect(filter(/^Gerente/)).toBeChecked();
		expect(rowNames()).toEqual(["Rafael Souza"]);
		expect(onProject().getByText("1 pessoa")).toBeInTheDocument();

		await userEvent.click(filter(/^Todos/));
		expect(rowNames()).toHaveLength(10);
	});

	test("shows only the assistants under Assistente", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		await userEvent.click(filter(/^Assistente/));

		expect(rowNames()).toEqual([
			"Diego Ramos",
			"Juliana Castro",
			"Lucas Martins",
			"Marcos Vieira",
			"Paula Rocha",
			"Renata Dias",
			"Tiago Almeida",
		]);
	});

	test("says Ninguém com esse papel. when a role has nobody", async () => {
		const team = teamOf(
			[memberOf("Paula Rocha", "assistant")],
			[adminOf("Ana Ribeiro")],
		);
		await openTeam(teamScreenApi({ role: "admin", team }).handler);

		expect(filter(/^Gerente/)).toHaveAccessibleName("Gerente, 0");
		await userEvent.click(filter(/^Gerente/));

		expect(onProject().queryAllByRole("listitem")).toHaveLength(0);
		expect(onProject().getByText("Ninguém com esse papel.")).toBeVisible();
	});

	test("says Ninguém com esse papel. when the name is on the team under another role", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		await userEvent.click(filter(/^Gerente/));
		await userEvent.type(searchBox(), "Paula");

		expect(onProject().queryAllByRole("listitem")).toHaveLength(0);
		expect(onProject().getByText("Ninguém com esse papel.")).toBeVisible();
	});

	test("combines the search with the role", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		await userEvent.click(filter(/^Assistente/));
		await userEvent.type(searchBox(), "MAR");

		expect(rowNames()).toEqual(["Lucas Martins", "Marcos Vieira"]);
	});
});
