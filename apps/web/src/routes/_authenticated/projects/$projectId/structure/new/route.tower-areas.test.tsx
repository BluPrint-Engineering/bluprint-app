import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	createButton,
	describeTower,
	open,
	user,
	wizardApi,
} from "@/test/structureWizard";

const towerButton = (name: string) =>
	screen.getByRole("button", { name: `Torres de ${name}` });

const towerMenu = (name: string) =>
	screen.findByRole("menu", { name: `Torres de ${name}` });

async function addTowerArea(name: string) {
	await user.type(
		screen.getByRole("textbox", { name: "Área comum de cada torre" }),
		`${name}{Enter}`,
	);
	expect(towerButton(name)).toHaveTextContent("Todas as torres");
}

async function chooseTowers(name: string, ...items: string[]) {
	await user.click(towerButton(name));
	const menu = await towerMenu(name);
	for (const item of items) {
		await user.click(
			within(menu).getByRole("menuitemcheckbox", { name: item }),
		);
	}
	await user.keyboard("{Escape}");
	await waitFor(() =>
		expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
	);
}

async function addAnotherTower() {
	await user.click(
		await screen.findByRole("button", { name: "Uma torre a mais" }),
	);
}

describe("structure wizard tower areas", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	test("hides the tower group when the work has one tower", async () => {
		open(wizardApi().handler);
		await describeTower("2", "01, 02");

		expect(screen.queryByText("Nas torres")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("textbox", { name: "Área comum de cada torre" }),
		).not.toBeInTheDocument();
	});

	test("keeps a party room on Torre A and a gym on Torre B, and follows a later tower only when every tower is chosen", async () => {
		open(wizardApi().handler);
		await describeTower("2", "01, 02");
		await addAnotherTower();
		await addTowerArea("Salão de festas");
		await user.click(towerButton("Salão de festas"));
		const menu = await towerMenu("Salão de festas");
		expect(
			within(menu).getByText("Uma torre criada depois também ganha esta área."),
		).toBeInTheDocument();
		await user.click(
			within(menu).getByRole("menuitemcheckbox", { name: "Torre B" }),
		);
		await user.keyboard("{Escape}");
		await addTowerArea("Academia");
		await chooseTowers("Academia", "Torre A");

		const preview = screen.getByRole("complementary", { name: "Prévia" });
		const towerA = within(preview).getByRole("list", {
			name: "Fachada da Torre A",
		});
		const towerB = within(preview).getByRole("list", {
			name: "Fachada da Torre B",
		});
		expect(within(towerA).getByText("Salão de festas")).toBeInTheDocument();
		expect(within(towerA).queryByText("Academia")).not.toBeInTheDocument();
		expect(within(towerB).getByText("Academia")).toBeInTheDocument();
		expect(
			within(towerB).queryByText("Salão de festas"),
		).not.toBeInTheDocument();

		await chooseTowers("Salão de festas", "Torre B");
		await addAnotherTower();

		const towerC = within(preview).getByRole("list", {
			name: "Fachada da Torre C",
		});
		expect(within(towerC).getByText("Salão de festas")).toBeInTheDocument();
		expect(within(towerC).queryByText("Academia")).not.toBeInTheDocument();
		expect(towerButton("Salão de festas")).toHaveTextContent("Todas as torres");
	});

	test("does not promise a later tower when the area only lists the towers that remain", async () => {
		open(wizardApi().handler);
		await describeTower("2", "01, 02");
		await addAnotherTower();
		await addAnotherTower();
		await addTowerArea("Salão de festas");
		await chooseTowers("Salão de festas", "Torre C");
		await user.click(screen.getByRole("button", { name: "Uma torre a menos" }));

		await user.click(towerButton("Salão de festas"));
		const menu = await towerMenu("Salão de festas");
		expect(
			within(menu).queryByText(
				"Uma torre criada depois também ganha esta área.",
			),
		).not.toBeInTheDocument();
		await user.keyboard("{Escape}");

		await addAnotherTower();
		const towerC = within(
			screen.getByRole("complementary", { name: "Prévia" }),
		).getByRole("list", { name: "Fachada da Torre C" });
		expect(
			within(towerC).queryByText("Salão de festas"),
		).not.toBeInTheDocument();
	});

	test("asks for a tower and sends nothing when none is chosen", async () => {
		const { handler, sent } = wizardApi();
		open(handler);
		await describeTower("2", "01, 02");
		await addAnotherTower();
		await addTowerArea("Salão de festas");
		await chooseTowers("Salão de festas", "Todas as torres");

		expect(towerButton("Salão de festas")).toHaveTextContent("Nenhuma torre");
		expect(screen.getByText("Escolha ao menos uma torre.")).toBeInTheDocument();

		await user.click(await createButton());

		await waitFor(() => expect(towerButton("Salão de festas")).toHaveFocus());
		expect(sent).toHaveLength(0);
	});
});
