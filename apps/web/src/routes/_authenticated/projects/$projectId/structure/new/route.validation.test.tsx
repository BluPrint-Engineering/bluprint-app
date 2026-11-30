import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	createButton,
	describeTower,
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

	describe("on the desktop", () => {
		test("refuses floors that are not whole numbers and clears each message once its field is edited", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2.5", "01, 04", { first: "2a" });
			await user.click(await createButton());

			expect(
				await screen.findByText("Use um andar a partir do 1º."),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"O último andar precisa ser igual ou maior que o primeiro.",
				),
			).toBeInTheDocument();
			expect(rangeRegion(1)).toHaveClass(
				"shadow-[inset_0_0_0_1px_var(--destructive)]",
			);
			expect(sent).toHaveLength(0);

			await user.type(
				screen.getByRole("textbox", { name: "Primeiro andar" }),
				"9",
			);

			expect(
				screen.queryByText("Use um andar a partir do 1º."),
			).not.toBeInTheDocument();
			expect(
				screen.getByText(
					"O último andar precisa ser igual ou maior que o primeiro.",
				),
			).toBeInTheDocument();
		});

		test("explains each missing field, scrolls to the first and focuses it, and sends nothing (W5)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await user.click(await createButton());

			expect(
				await screen.findByText("Informe o primeiro andar."),
			).toBeInTheDocument();
			expect(screen.getByText("Informe o último andar.")).toBeInTheDocument();
			expect(
				screen.getByText("Informe os finais desta faixa."),
			).toBeInTheDocument();
			expect(
				screen.queryByText("Separe os finais com vírgula e espaço."),
			).not.toBeInTheDocument();
			await waitFor(() => {
				expect(
					screen.getByRole("textbox", { name: "Primeiro andar" }),
				).toHaveFocus();
			});
			expect(
				screen.getByRole("textbox", { name: "Último andar" }),
			).toHaveAttribute("aria-invalid", "true");
			expect(
				screen.getByRole("textbox", { name: "Finais" }),
			).toHaveAccessibleDescription("Informe os finais desta faixa.");
			expect(sent).toHaveLength(0);
		});

		test("compares the last floor with the first and clears the message once it is fixed (W5)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01, 04", { first: "5" });
			await user.click(await createButton());

			expect(
				await screen.findByText(
					"O último andar precisa ser igual ou maior que o primeiro.",
				),
			).toBeInTheDocument();

			await typeInto("Último andar", "8");

			expect(
				screen.queryByText(
					"O último andar precisa ser igual ou maior que o primeiro.",
				),
			).not.toBeInTheDocument();
		});

		test("asks for a name and refuses a repeated one with several towers (W5)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("3", "01, 04");
			await user.click(
				await screen.findByRole("button", { name: "Uma torre a mais" }),
			);
			await typeInto("Nome", "", 1);
			await user.click(await createButton());

			expect(
				await screen.findByText("Informe o nome da torre."),
			).toBeInTheDocument();

			await typeInto("Nome", " torre  a ", 1);
			await user.click(await createButton());

			expect(
				await screen.findByText("Já existe outra torre com esse nome."),
			).toBeInTheDocument();
			expect(sent).toHaveLength(0);
		});

		test("clears the last floor's message once the first floor is fixed (W5)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01, 04", { first: "5" });
			await user.click(await createButton());
			await screen.findByText(
				"O último andar precisa ser igual ou maior que o primeiro.",
			);

			await typeInto("Primeiro andar", "1");

			expect(
				screen.queryByText(
					"O último andar precisa ser igual ou maior que o primeiro.",
				),
			).not.toBeInTheDocument();
		});
	});
});
