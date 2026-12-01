import { screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	describeTower,
	open,
	pathFor,
	scenario,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";

describe("structure wizard preview", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	test("shows tower and project common areas in their own rows", async () => {
		open(wizardApi().handler);
		await describeTower("2", "01, 02");
		await user.click(
			await screen.findByRole("button", { name: "Uma torre a mais" }),
		);
		await user.type(
			screen.getByRole("textbox", { name: "Área comum da obra" }),
			"Guarita{Enter}",
		);
		await user.type(
			screen.getByRole("textbox", { name: "Área comum de cada torre" }),
			"Salão{Enter}",
		);
		const preview = screen.getByRole("complementary", { name: "Prévia" });
		for (const name of ["Torre A", "Torre B"]) {
			const facade = within(preview).getByRole("list", {
				name: `Fachada da ${name}`,
			});
			expect(within(facade).getByText("Da torre")).toBeInTheDocument();
			expect(within(facade).getByText("Salão")).toBeInTheDocument();
		}
		expect(within(preview).getByText("Da obra")).toBeInTheDocument();
		expect(within(preview).getAllByText("Guarita")).toHaveLength(1);
	});

	test("lists every project common area by its full name", async () => {
		open(wizardApi().handler);
		await describeTower("2", "01, 02");
		const names = [
			"Guarita",
			"Piscina",
			"Salão de festas",
			"Academia",
			"Churrasqueira",
			"Playground",
		];
		for (const name of names) {
			await user.type(
				screen.getByRole("textbox", { name: "Área comum da obra" }),
				`${name}{Enter}`,
			);
		}
		const projectRow = within(
			screen.getByRole("complementary", { name: "Prévia" }),
		).getByRole("list", { name: "Áreas comuns da obra" });
		for (const name of names) {
			expect(within(projectRow).getByText(name)).toBeInTheDocument();
		}
	});

	test("omits empty area rows and preserves the summary and note", async () => {
		open(wizardApi().handler);
		await describeTower("2", "01, 02");
		const preview = screen.getByRole("complementary", { name: "Prévia" });
		expect(
			within(preview).getByText("1 torre · 3 andares · 4 unidades"),
		).toBeInTheDocument();
		expect(within(preview).queryByText("Da torre")).not.toBeInTheDocument();
		expect(within(preview).queryByText("Da obra")).not.toBeInTheDocument();
		expect(
			within(preview).getByText(
				/Nada é salvo antes de criar\. Depois, tudo se ajusta na fachada e na configuração\./,
			),
		).toBeInTheDocument();
	});

	test("adding floors previews only the new floors", async () => {
		const { handler, towerB } = scenario();
		open(handler, pathFor(towerB.id));
		await typeInto("Último andar", "12");
		await typeInto("Finais", "01, 02");
		const preview = screen.getByRole("complementary", { name: "Prévia" });
		const facade = within(preview).getByRole("list", {
			name: "Fachada da Torre B",
		});
		expect(within(facade).getByText("12º")).toBeInTheDocument();
		expect(within(facade).getByText("11º")).toBeInTheDocument();
		expect(within(facade).queryByText("10º")).not.toBeInTheDocument();
		expect(within(preview).queryByText("Da torre")).not.toBeInTheDocument();
		expect(within(preview).queryByText("Da obra")).not.toBeInTheDocument();
	});

	test("shows no tower rows for an incomplete range", async () => {
		open(wizardApi().handler);
		await user.click(
			await screen.findByRole("button", { name: "Uma torre a mais" }),
		);
		await user.type(
			screen.getByRole("textbox", { name: "Área comum de cada torre" }),
			"Salão{Enter}",
		);
		const preview = screen.getByRole("complementary", { name: "Prévia" });
		expect(
			within(preview).getAllByText("Preencha as faixas para ver os andares."),
		).toHaveLength(2);
		expect(within(preview).queryByText("Da torre")).not.toBeInTheDocument();
		expect(
			within(preview).queryByRole("list", { name: "Fachada da Torre A" }),
		).not.toBeInTheDocument();
	});
});
