import type { CreateStructure } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	balance,
	checkHall,
	createButton,
	describeTower,
	OBRA,
	open,
	rangeRegion,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";

describe("structure wizard", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("the floor ranges", () => {
		async function teamRequest() {
			await describeTower("10", "01, 02", { first: "2" });
			await user.click(screen.getByRole("button", { name: "Faixa" }));
			expect(
				within(rangeRegion(2)).getByRole("textbox", {
					name: "Primeiro andar",
				}),
			).toHaveValue("11");
			await typeInto("Último andar", "17", 1);
			await typeInto("Finais", "01", 1);
		}

		test("builds the team's tower from two ranges and sends exactly what the preview shows", async () => {
			const { handler, sent } = wizardApi();
			const { router } = open(handler);
			await teamRequest();

			expect(
				within(rangeRegion(1)).getByText(
					"18 unidades · 9 andares · finais 01 e 02",
				),
			).toBeInTheDocument();
			expect(
				within(rangeRegion(2)).getByText("7 unidades · 7 andares · final 01"),
			).toBeInTheDocument();
			expect(
				screen.getByText("Total: 25 unidades em 16 andares"),
			).toBeInTheDocument();
			const facade = screen.getByRole("list", { name: "Fachada da Torre A" });
			for (const name of ["201", "202", "1001", "1002", "1101", "1701"]) {
				expect(within(facade).getByText(name)).toBeInTheDocument();
			}
			expect(within(facade).queryByText("1102")).not.toBeInTheDocument();
			expect(within(facade).queryByText("1º")).not.toBeInTheDocument();
			const shown = within(facade)
				.getAllByTitle("Tipologia A")
				.map((unit) => unit.textContent);

			await user.click(await createButton());

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			const units = (sent[0] as CreateStructure).locations
				.filter(({ type }) => type === "unit")
				.map(({ name }) => name);
			expect(units).toHaveLength(25);
			expect(units.toSorted()).toEqual(shown.toSorted());
			expect(units).not.toContain("1102");
		});

		test("takes a range out with its own button", async () => {
			const { handler } = wizardApi();
			open(handler);
			await teamRequest();

			await user.click(screen.getByRole("button", { name: "Tirar a faixa 1" }));

			expect(
				screen.queryByRole("region", { name: "Faixa 2" }),
			).not.toBeInTheDocument();
			expect(
				within(rangeRegion(1)).getByRole("textbox", { name: "Primeiro andar" }),
			).toHaveValue("11");
			expect(
				screen.queryByRole("button", { name: "Tirar a faixa 1" }),
			).not.toBeInTheDocument();
			expect(
				screen.getByText("Total: 7 unidades em 7 andares"),
			).toBeInTheDocument();
		});

		test("creates a floor without units, with the Hall when it is on", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await user.click(screen.getByRole("button", { name: "Faixa" }));
			await typeInto("Último andar", "3", 1);
			const leisure = within(rangeRegion(2));

			await user.click(
				leisure.getByRole("checkbox", { name: "Andares sem unidades" }),
			);

			expect(
				leisure.getByRole("checkbox", { name: "Andares sem unidades" }),
			).toHaveAccessibleDescription("Só áreas comuns, como um andar de lazer.");
			expect(
				leisure.queryByRole("textbox", { name: "Finais" }),
			).not.toBeInTheDocument();
			expect(leisure.getByText("0 unidades · 1 andar")).toBeInTheDocument();
			expect(
				screen.getByText("Total: 4 unidades em 3 andares"),
			).toBeInTheDocument();

			await checkHall();

			const facade = screen.getByRole("list", { name: "Fachada da Torre A" });
			const third = within(facade).getByText("3º").closest("li");
			expect(third).toHaveTextContent("3ºHall");
			expect(
				screen.getByText("1 torre · 4 andares · 4 unidades"),
			).toBeInTheDocument();
		});

		test("asks for the finals of a range and keeps the tower out of the preview", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("4", "", { first: "2" });

			expect(
				screen.getByText("Complete as faixas desta torre para ver os andares."),
			).toBeInTheDocument();
			expect(
				screen.getByText("Total: 0 unidades em 0 andares"),
			).toBeInTheDocument();
			await user.click(await createButton());

			expect(
				await screen.findByText("Informe os finais desta faixa."),
			).toBeInTheDocument();
			expect(
				within(rangeRegion(1)).getByText(
					"Preencha a faixa para ver as unidades.",
				),
			).toBeInTheDocument();
			await waitFor(() => {
				expect(screen.getByRole("textbox", { name: "Finais" })).toHaveFocus();
			});
			expect(sent).toHaveLength(0);
		});

		test("names the range a floor is already in, leaves the tower out of the preview and the count and focuses it", async () => {
			const { handler, sent } = wizardApi({ units: balance(30) });
			open(handler);
			await teamRequest();

			await typeInto("Primeiro andar", "10", 1);

			const overlap =
				"O 10º andar já está na faixa 1. Cada andar fica numa faixa só.";
			expect(within(rangeRegion(2)).getByText(overlap)).toBeInTheDocument();
			expect(rangeRegion(2)).toHaveClass(
				"shadow-[inset_0_0_0_1px_var(--destructive)]",
			);
			expect(rangeRegion(1)).not.toHaveClass(
				"shadow-[inset_0_0_0_1px_var(--destructive)]",
			);
			expect(
				screen.getByText("Total: 0 unidades em 0 andares"),
			).toBeInTheDocument();
			expect(
				screen.getByText("Complete as faixas desta torre para ver os andares."),
			).toBeInTheDocument();
			expect(
				await screen.findByText(
					"Complete as faixas para ver quanto da reserva esta estrutura usa.",
				),
			).toBeInTheDocument();
			expect(
				screen.queryByText(/Faltam \d+ unidades na reserva/),
			).not.toBeInTheDocument();

			await user.click(await createButton());

			const first = within(rangeRegion(2)).getByRole("textbox", {
				name: "Primeiro andar",
			});
			await waitFor(() => expect(first).toHaveFocus());
			expect(first).toHaveAttribute("aria-invalid", "true");
			expect(first).toHaveAccessibleDescription(overlap);
			expect(sent).toHaveLength(0);
		});

		test("refuses letters for a range with more than 26 finals and changes nothing", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01, 02");
			await user.click(screen.getByRole("button", { name: "Faixa" }));
			await typeInto("Último andar", "5", 1);
			await typeInto("Finais", "01, 28", 1);

			await user.click(screen.getByRole("radio", { name: "1A, 1B" }));

			expect(
				screen.getByText(
					"A faixa 2 da Torre A tem 28 finais. Com letras, o máximo é 26, de A a Z.",
				),
			).toBeInTheDocument();
			expect(screen.getByRole("radio", { name: "101, 102" })).toBeChecked();
			expect(
				screen
					.getAllByRole("textbox", { name: "Finais" })
					.map((field) => (field as HTMLInputElement).value),
			).toEqual(["01, 02", "01, 28"]);
			expect(
				within(
					screen.getByRole("list", { name: "Fachada da Torre A" }),
				).getByText("528"),
			).toBeInTheDocument();
		});

		test("refuses letters for a range with a final past 26 and changes nothing", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01, 02");
			await user.click(screen.getByRole("button", { name: "Faixa" }));
			await typeInto("Último andar", "5", 1);
			await typeInto("Finais", "05, 30", 1);

			await user.click(screen.getByRole("radio", { name: "1A, 1B" }));

			expect(
				screen.getByText(
					"A faixa 2 da Torre A vai até o final 30. Com letras, o máximo é 26, de A a Z.",
				),
			).toBeInTheDocument();
			expect(screen.getByRole("radio", { name: "101, 102" })).toBeChecked();
			expect(
				screen
					.getAllByRole("textbox", { name: "Finais" })
					.map((field) => (field as HTMLInputElement).value),
			).toEqual(["01, 02", "05, 30"]);
			expect(
				within(
					screen.getByRole("list", { name: "Fachada da Torre A" }),
				).getByText("530"),
			).toBeInTheDocument();
		});

		test("explains finals that are not numbers or letters", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01, x");
			await user.click(await createButton());

			expect(
				await screen.findByText("Use números de 1 a 30, como 01, 02."),
			).toBeInTheDocument();

			await typeInto("Finais", "A, B");
			await user.click(screen.getByRole("radio", { name: "1A, 1B" }));
			await typeInto("Finais", "A, 1");
			await user.click(await createButton());

			expect(
				await screen.findByText("Use letras de A a Z, como A, B."),
			).toBeInTheDocument();
		});
	});
});
