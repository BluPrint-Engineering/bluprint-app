import { act, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	addFloorArea,
	checkHall,
	commonAreasStep,
	createButton,
	describeTower,
	floorAreaForm,
	floorAreaRow,
	open,
	towersStep,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

describe("structure wizard", { timeout: 30_000 }, () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("on the desktop", () => {
		test("takes the areas of the project, of each tower and of one floor (W2)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("12", "01, 04");
			await user.click(
				await towersStep().findByRole("button", { name: "Uma torre a mais" }),
			);

			await user.type(
				screen.getByRole("textbox", { name: "Área comum da obra" }),
				"Guarita{Enter}",
			);
			await user.type(
				screen.getByRole("textbox", { name: "Área comum de cada torre" }),
				"Salão de festas{Enter}",
			);
			await user.click(
				commonAreasStep().getByRole("button", { name: "Área comum num andar" }),
			);
			await user.type(
				screen.getByRole("textbox", { name: "Nome da área comum" }),
				"Terraço",
			);
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Torre" }),
				"Torre B",
			);
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Andar" }),
				"12º andar",
			);
			await user.click(
				floorAreaForm().getByRole("button", { name: "Adicionar ao andar" }),
			);

			expect(
				await screen.findByText("· Torre B, 12º andar"),
			).toBeInTheDocument();
			expect(screen.getByText(/^6 áreas comuns/)).toBeInTheDocument();
			const facade = screen.getByRole("list", { name: "Fachada da Torre B" });
			expect(within(facade).getByText("Terraço")).toBeInTheDocument();
			const projectAreas = commonAreasStep().getByRole("button", {
				name: "Tirar Guarita",
			});
			await user.click(projectAreas);
			expect(screen.getByText(/^5 áreas comuns/)).toBeInTheDocument();
		});

		test("refuses a repeated area and does not offer a floor outside the tower", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("12", "01, 04");
			const field = await screen.findByRole("textbox", {
				name: "Área comum da obra",
			});
			await user.type(field, "Guarita{Enter}");

			await user.type(field, " guarita {Enter}");

			expect(
				screen.getByText("Essa área comum já está na lista."),
			).toBeInTheDocument();
			const areaList = commonAreasStep()
				.getByRole("button", { name: "Tirar Guarita" })
				.closest("ul");
			expect(areaList).not.toBeNull();
			expect(
				within(areaList as HTMLUListElement).getAllByText("Guarita"),
			).toHaveLength(1);

			await user.click(
				commonAreasStep().getByRole("button", { name: "Área comum num andar" }),
			);
			await user.type(
				screen.getByRole("textbox", { name: "Nome da área comum" }),
				"Terraço",
			);
			const floors = screen.getByRole("combobox", { name: "Andar" });
			expect(
				within(floors)
					.getAllByRole("option")
					.map((option) => option.textContent),
			).not.toContain("13º andar");
			expect(
				screen.queryByRole("textbox", { name: "Andar" }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByText("O andar precisa estar entre o 1º e o 12º."),
			).not.toBeInTheDocument();
		});

		test("flags a one-floor area left outside the tower's floors, focuses its row and sends nothing (W5)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("20", "01, 04");
			await addFloorArea("Terraço", "20");
			await typeInto("Último andar", "15");

			await user.click(await createButton());

			const row = floorAreaRow("Terraço");
			expect(row).toHaveAccessibleDescription(
				"O andar precisa estar entre o 1º e o 15º.",
			);
			await waitFor(() => expect(row).toHaveFocus());
			expect(screen.getByText("· Torre A, 20º andar")).toBeInTheDocument();
			expect(sent).toHaveLength(0);

			await typeInto("Último andar", "20");

			expect(row).not.toHaveAccessibleDescription();
			await user.click(await createButton());

			await waitFor(() => expect(sent).toHaveLength(1));
			expect(
				sent[0]?.locations.filter((location) => location.name === "Terraço"),
			).toHaveLength(1);
		});

		test("refuses a one-floor area that repeats a name on its floor or the hall", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("12", "01, 04");
			await checkHall();
			await addFloorArea("Terraço", "12");

			await user.click(
				commonAreasStep().getByRole("button", { name: "Área comum num andar" }),
			);
			await user.type(
				screen.getByRole("textbox", { name: "Nome da área comum" }),
				" terraço",
			);
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Andar" }),
				"12º andar",
			);
			await user.click(
				floorAreaForm().getByRole("button", { name: "Adicionar ao andar" }),
			);

			expect(
				screen.getByText("Esse andar já tem uma área comum com esse nome."),
			).toBeInTheDocument();

			await typeInto("Nome da área comum", "Hall");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Andar" }),
				"5º andar",
			);
			await user.click(
				floorAreaForm().getByRole("button", { name: "Adicionar ao andar" }),
			);

			expect(
				screen.getByText("Esse andar já tem uma área comum com esse nome."),
			).toBeInTheDocument();
			expect(screen.getAllByText(/· Torre A, \d+º andar/)).toHaveLength(1);
		});

		test("keeps an open one-floor area form across the phone breakpoint", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("12", "01, 04");
			await user.click(
				commonAreasStep().getByRole("button", { name: "Área comum num andar" }),
			);
			await user.type(
				screen.getByRole("textbox", { name: "Nome da área comum" }),
				"Terraço",
			);
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Andar" }),
				"12º andar",
			);

			act(() => setViewport("phone"));
			expect(await screen.findByText("Passo 1 de 5")).toBeInTheDocument();
			act(() => setViewport("desktop"));

			expect(
				await screen.findByRole("textbox", { name: "Nome da área comum" }),
			).toHaveValue("Terraço");
			expect(screen.getByRole("combobox", { name: "Andar" })).toHaveValue("12");
			await user.click(
				floorAreaForm().getByRole("button", { name: "Adicionar ao andar" }),
			);
			expect(
				await screen.findByText("· Torre A, 12º andar"),
			).toBeInTheDocument();
		});

		test("offers only the ground floor while the tower's floors are not filled in", async () => {
			const { handler } = wizardApi();
			open(handler);
			await user.click(
				await screen.findByRole("button", { name: "Área comum num andar" }),
			);

			expect(
				within(screen.getByRole("combobox", { name: "Andar" }))
					.getAllByRole("option")
					.map((option) => option.textContent),
			).toEqual(["Térreo"]);

			await user.click(
				screen.getByRole("checkbox", { name: "Térreo sem unidades" }),
			);
			await user.type(
				screen.getByRole("textbox", { name: "Nome da área comum" }),
				"Terraço",
			);
			await user.click(
				floorAreaForm().getByRole("button", { name: "Adicionar ao andar" }),
			);

			expect(
				screen.getByText("Confira os andares da torre primeiro."),
			).toBeInTheDocument();
			expect(screen.queryByText(/· Torre A/)).not.toBeInTheDocument();
		});

		test("lists the tower's floors from the highest to the ground and resets on a tower change", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01");
			await user.click(
				towersStep().getByRole("button", { name: "Uma torre a mais" }),
			);
			await typeInto("Último andar", "2", 1);
			await user.click(
				commonAreasStep().getByRole("button", { name: "Área comum num andar" }),
			);

			const floors = screen.getByRole("combobox", { name: "Andar" });
			expect(
				within(floors)
					.getAllByRole("option")
					.map((option) => option.textContent),
			).toEqual(["3º andar", "2º andar", "1º andar", "Térreo"]);
			expect(floors).toHaveValue("3");
			await user.selectOptions(floors, "1º andar");
			expect(floors).toHaveValue("1");

			await user.selectOptions(
				screen.getByRole("combobox", { name: "Torre" }),
				"Torre B",
			);
			expect(
				within(floors)
					.getAllByRole("option")
					.map((option) => option.textContent),
			).toEqual(["2º andar", "1º andar", "Térreo"]);
			expect(floors).toHaveValue("2");
		});

		test("refuses the entrance hall name on the ground floor, on the name field", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01");
			await user.click(
				commonAreasStep().getByRole("button", { name: "Área comum num andar" }),
			);
			await user.type(
				screen.getByRole("textbox", { name: "Nome da área comum" }),
				"Hall de entrada",
			);
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Andar" }),
				"Térreo",
			);
			await user.click(
				floorAreaForm().getByRole("button", { name: "Adicionar ao andar" }),
			);

			expect(
				screen.getByRole("textbox", { name: "Nome da área comum" }),
			).toBeInvalid();
			expect(screen.getByRole("combobox", { name: "Andar" })).toBeValid();
			expect(
				screen.getByText("Esse andar já tem uma área comum com esse nome."),
			).toBeInTheDocument();
			expect(screen.queryByText("· Torre A, Térreo")).not.toBeInTheDocument();
		});
	});
});
