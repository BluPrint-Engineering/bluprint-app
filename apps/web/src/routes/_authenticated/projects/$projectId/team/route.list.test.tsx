import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import {
	casaMoinhos,
	filter,
	onProject,
	openTeam,
	rowNames,
	rowOf,
	teamScreenApi,
} from "@/test/teamScreen";

afterEach(resetStubsAndToasts);

describe("the Equipe list (E2)", () => {
	test("heads the screen with Equipe, the project's name and the way back to its home", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		expect(
			screen.getByRole("heading", { level: 1, name: "Equipe" }),
		).toBeVisible();
		expect(screen.getByText("Casa Moinhos")).toBeVisible();
		expect(
			screen.getByRole("link", { name: "Início da obra" }),
		).toHaveAttribute("href", `/projects/${casaMoinhos("manager").id}`);
	});

	test("lists managers, then assistants, then the admin as Admin · todas as obras, with the viewer marked Você", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		expect(rowNames()).toEqual([
			"Ana Ribeiro",
			"Diego Ramos",
			"Juliana Castro",
			"Lucas Martins",
			"Marcos Vieira",
			"Paula Rocha",
			"Renata Dias",
			"Tiago Almeida",
			"Carla Mendes",
		]);
		expect(rowOf("Ana Ribeiro").getByText("Gerente")).toBeVisible();
		expect(rowOf("Ana Ribeiro").getByText("Você")).toBeVisible();
		expect(rowOf("Paula Rocha").getByText("Assistente")).toBeVisible();
		expect(rowOf("Paula Rocha").queryByText("Você")).toBeNull();
		expect(
			rowOf("Carla Mendes").getByText("Admin · todas as obras"),
		).toBeVisible();
		expect(onProject().getByText("9 pessoas")).toBeInTheDocument();
	});

	test("counts everyone in Todos, the admin included, and each role apart", async () => {
		await openTeam(teamScreenApi({ role: "manager" }).handler);

		expect(filter(/^Todos/)).toHaveAccessibleName("Todos, 9");
		expect(filter(/^Todos/)).toBeChecked();
		expect(filter(/^Gerente/)).toHaveAccessibleName("Gerente, 1");
		expect(filter(/^Assistente/)).toHaveAccessibleName("Assistente, 7");
	});

	test("marks the admin who is looking at their own row", async () => {
		await openTeam(teamScreenApi({ role: "admin" }).handler);

		expect(rowNames().slice(-2)).toEqual(["Ana Ribeiro", "Carla Mendes"]);
		expect(rowOf("Ana Ribeiro").getByText("Você")).toBeVisible();
		expect(
			rowOf("Ana Ribeiro").getByText("Admin · todas as obras"),
		).toBeVisible();
	});

	test("explains on the help of Na obra who may change the team", async () => {
		await openTeam(teamScreenApi({ role: "assistant" }).handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Ajuda: Na obra" }),
		);

		expect(
			await onProject().findByText(
				"Só o admin e o gerente da obra mudam a equipe. O admin da construtora vê todas as obras.",
			),
		).toBeVisible();
	});
});
