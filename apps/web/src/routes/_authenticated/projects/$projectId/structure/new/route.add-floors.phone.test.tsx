import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	addButton,
	OBRA,
	open,
	pathFor,
	scenario,
	toStepOnPhone,
	typeInto,
	user,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

describe("adding floors to a tower (W9)", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("on the phone", () => {
		test("goes through three steps to the preview and adds the floors (A1, A8)", async () => {
			setViewport("phone");
			const { handler, towerB, created } = scenario({ remaining: 12 });
			const { router } = open(handler, pathFor(towerB.id));

			expect(await screen.findByText("Passo 1 de 3")).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: "Novos andares" }),
			).toBeInTheDocument();
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");
			await toStepOnPhone("Prévia");

			expect(screen.getByText("Passo 3 de 3")).toBeInTheDocument();
			expect(
				screen.getByText("Torre B ganha 2 andares e 8 unidades"),
			).toBeInTheDocument();
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 2 andares" }),
			);

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(
					`/projects/${OBRA.id}/locations/${towerB.id}`,
				);
			});
			expect(created).toHaveLength(1);
			expect(
				await screen.findByText("2 andares adicionados à Torre B."),
			).toBeInTheDocument();
		});

		test("rides the over-reserve alert in the bottom bar above the disabled button (W9b)", async () => {
			setViewport("phone");
			const { handler, towerB } = scenario({
				summary: { ...OBRA, role: "manager" },
				remaining: 6,
			});
			open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");
			await toStepOnPhone("Prévia");

			const alert = await screen.findByText("Faltam 4 unidades na reserva");
			const button = await addButton();
			expect(button).toBeDisabled();
			expect(button).toHaveAccessibleDescription(
				/^Faltam 4 unidades na reserva Estes andares usam\s10 e a obra ainda tem\s6\./,
			);
			expect(alert.closest("div[class*='fixed']")).toContainElement(button);
		});
	});
});
