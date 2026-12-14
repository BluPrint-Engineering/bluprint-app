import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { describeTower, open, user, wizardApi } from "@/test/structureWizard";

describe("structure wizard basements", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	test("a tower takes up to nine empty basements that show on the facade and in the floor list", async () => {
		const { handler } = wizardApi();
		open(handler);
		await describeTower("2", "01");
		const more = await screen.findByRole("button", {
			name: "Um subsolo a mais",
		});
		const fewer = screen.getByRole("button", { name: "Um subsolo a menos" });
		expect(fewer).toBeDisabled();

		await user.click(more);
		await user.click(more);

		const facade = screen.getByRole("list", { name: "Fachada da Torre A" });
		const labels = within(facade)
			.getAllByRole("listitem")
			.map((item) => item.textContent);
		expect(labels.slice(-3)).toEqual([
			"TérreoHall de entrada",
			"Subsolo 1",
			"Subsolo 2",
		]);

		await user.click(
			screen.getByRole("button", { name: "Área comum num andar" }),
		);
		const floors = screen.getByRole("combobox", { name: "Andar" });
		expect(
			within(floors)
				.getAllByRole("option")
				.map((option) => option.textContent),
		).toEqual(["2º andar", "1º andar", "Térreo", "Subsolo 1", "Subsolo 2"]);

		for (let count = 2; count < 9; count++) await user.click(more);
		expect(more).toBeDisabled();
	});

	test("a garage put in a basement shows on that floor and uses 1 of the reserve", async () => {
		const { handler } = wizardApi();
		open(handler);
		await describeTower("2", "01");
		await user.click(
			await screen.findByRole("button", { name: "Um subsolo a mais" }),
		);
		expect(
			await screen.findByText(/^Esta estrutura usa 3 de/),
		).toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: "Área comum num andar" }),
		);
		await user.type(
			screen.getByRole("textbox", { name: "Nome da área comum" }),
			"Garagem",
		);
		await user.selectOptions(
			screen.getByRole("combobox", { name: "Andar" }),
			"Subsolo",
		);
		await user.click(
			screen.getByRole("button", { name: "Adicionar ao andar" }),
		);

		expect(await screen.findByText("· Torre A, Subsolo")).toBeInTheDocument();
		const facade = screen.getByRole("list", { name: "Fachada da Torre A" });
		const basement = within(facade)
			.getAllByRole("listitem")
			.find((item) => item.textContent?.startsWith("Subsolo"));
		expect(basement).toHaveTextContent("Garagem");
		expect(screen.getByText(/^Esta estrutura usa 4 de/)).toBeInTheDocument();
	});

	test("a garage form whose basement was removed asks for a new floor instead of moving to another", async () => {
		const { handler } = wizardApi();
		open(handler);
		await describeTower("2", "01");
		const more = await screen.findByRole("button", {
			name: "Um subsolo a mais",
		});
		await user.click(more);
		await user.click(more);
		await user.click(
			screen.getByRole("button", { name: "Área comum num andar" }),
		);
		await user.type(
			screen.getByRole("textbox", { name: "Nome da área comum" }),
			"Garagem",
		);
		await user.selectOptions(
			screen.getByRole("combobox", { name: "Andar" }),
			"Subsolo 2",
		);

		await user.click(
			screen.getByRole("button", { name: "Um subsolo a menos" }),
		);
		await user.click(
			screen.getByRole("button", { name: "Adicionar ao andar" }),
		);

		expect(await screen.findByText("Escolha o andar.")).toBeInTheDocument();
		expect(screen.queryByText(/^· Torre A/)).not.toBeInTheDocument();
		expect(
			screen.getByRole("textbox", { name: "Nome da área comum" }),
		).toHaveValue("Garagem");
	});

	test("a garage form whose tower was removed asks for a new floor instead of using the same basement of another tower", async () => {
		const { handler } = wizardApi();
		open(handler);
		await describeTower("2", "01");
		const more = await screen.findByRole("button", {
			name: "Um subsolo a mais",
		});
		await user.click(more);
		await user.click(more);
		await user.click(
			await screen.findByRole("button", { name: "Uma torre a mais" }),
		);
		await user.click(
			screen.getByRole("button", { name: "Área comum num andar" }),
		);
		await user.type(
			screen.getByRole("textbox", { name: "Nome da área comum" }),
			"Garagem",
		);
		await user.selectOptions(
			screen.getByRole("combobox", { name: "Torre" }),
			"Torre B",
		);
		await user.selectOptions(
			screen.getByRole("combobox", { name: "Andar" }),
			"Subsolo 2",
		);

		await user.click(screen.getByRole("button", { name: "Uma torre a menos" }));
		await user.click(
			screen.getByRole("button", { name: "Adicionar ao andar" }),
		);

		expect(await screen.findByText("Escolha o andar.")).toBeInTheDocument();
		expect(screen.queryByText(/^· Torre A/)).not.toBeInTheDocument();
	});

	test("a garage form that kept the suggested floor of a removed tower asks for a floor instead of using another tower", async () => {
		const { handler } = wizardApi();
		open(handler);
		await describeTower("2", "01");
		await user.click(
			await screen.findByRole("button", { name: "Uma torre a mais" }),
		);
		await user.click(
			screen.getByRole("button", { name: "Área comum num andar" }),
		);
		await user.type(
			screen.getByRole("textbox", { name: "Nome da área comum" }),
			"Garagem",
		);
		await user.selectOptions(
			screen.getByRole("combobox", { name: "Torre" }),
			"Torre B",
		);

		await user.click(screen.getByRole("button", { name: "Uma torre a menos" }));
		await user.click(
			screen.getByRole("button", { name: "Adicionar ao andar" }),
		);

		expect(await screen.findByText("Escolha o andar.")).toBeInTheDocument();
		expect(screen.queryByText(/^· Torre A/)).not.toBeInTheDocument();
	});
});
