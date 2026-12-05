import { screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { floor, tower } from "@/test/structureApi/builders";
import {
	addButton,
	OBRA,
	open,
	pathFor,
	scenario,
	typedFloors,
	typeInto,
	user,
} from "@/test/structureWizard";

describe("adding floors to a tower (W9)", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("on the desktop", () => {
		test("validates against the tower read again, not against what the draft stored", async () => {
			const { handler, towerB, created } = scenario({ remaining: 20 });
			const { queryClient } = open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01");
			towerB.floors.push(floor("11º andar", ["1101"], ["Hall"], 11));
			await queryClient.invalidateQueries({ queryKey: ["structure", OBRA.id] });

			expect(
				await screen.findByText("A Torre B já tem o 11º andar."),
			).toBeInTheDocument();
			await user.click(await addButton());
			expect(created).toHaveLength(0);
		});

		test("refuses floors the tower already has before sending anything", async () => {
			const { handler, towerB, created } = scenario({ remaining: 20 });
			open(handler, pathFor(towerB.id));
			await typeInto("Do andar", "9");
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01");
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 4 andares" }),
			);

			expect(
				await screen.findByText("A Torre B já tem o 9º andar."),
			).toBeInTheDocument();
			expect(created).toHaveLength(0);
			expect(screen.getByRole("textbox", { name: "Do andar" })).toHaveFocus();
		});

		test("continues past a renamed top floor", async () => {
			const withCobertura = tower("Torre B", [
				...typedFloors(1, 3, ["Tipologia A"]),
				floor("Cobertura", [{ name: "401", typology: "Tipologia A" }]),
			]);
			const { handler } = scenario({ towerB: withCobertura });
			open(handler, pathFor(withCobertura.id));
			expect(
				await screen.findByRole("textbox", { name: "Do andar" }),
			).toHaveValue("4");
		});

		test("refuses floors whose units a renamed top floor already has before sending anything", async () => {
			const withCobertura = tower("Torre B", [
				...typedFloors(1, 12, ["Tipologia A", "Tipologia A"]),
				floor("Cobertura", [
					{ name: "1301", typology: "Tipologia A" },
					{ name: "1302", typology: "Tipologia A" },
				]),
			]);
			const { handler, created } = scenario({ towerB: withCobertura });
			open(handler, pathFor(withCobertura.id));
			expect(
				await screen.findByRole("textbox", { name: "Do andar" }),
			).toHaveValue("13");
			await typeInto("Último andar", "14");
			await typeInto("Finais", "01");
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 2 andares" }),
			);

			expect(
				await screen.findByText(
					"A Torre B já tem a unidade 1301. Use outro andar ou outros finais.",
				),
			).toBeInTheDocument();
			expect(created).toHaveLength(0);
			expect(screen.getByRole("textbox", { name: "Do andar" })).toHaveFocus();
		});
	});
});
