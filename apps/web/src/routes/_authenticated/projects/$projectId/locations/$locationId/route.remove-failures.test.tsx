import { PROJECT_DELIVERED } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	build,
	failure,
	obra,
	pathOf,
	pick,
	user,
} from "@/test/locationRemove";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("when removing fails (R8)", () => {
	test("keeps the unit where it was and says so in a toast", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remove: failure });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		await pick("Ações da unidade 904", "Remover unidade");

		expect(
			await screen.findByText(
				"Não foi possível remover a unidade 904. Confira sua conexão e tente de novo.",
			),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Ações da unidade 904" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Desfazer" }),
		).not.toBeInTheDocument();
	});

	test("closes the confirmation and stays on the floor", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remove: failure });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await pick("Ações do andar", "Remover andar");
		const dialog = await screen.findByRole("alertdialog");

		await user.click(within(dialog).getByRole("button", { name: "Excluir" }));

		expect(
			await screen.findByText(
				"Não foi possível remover o 9º andar. Confira sua conexão e tente de novo.",
			),
		).toBeVisible();
		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		});
		expect(
			screen.getByRole("heading", { level: 1, name: "9º andar" }),
		).toBeInTheDocument();
	});

	test("turns the screen read-only when the obra was delivered meanwhile", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remove: () => problem(409, PROJECT_DELIVERED),
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		await pick("Ações da unidade 904", "Remover unidade");

		await waitFor(() => expect(api.removed).toHaveLength(1));
		expect(
			screen.queryByText(/Não foi possível remover/),
		).not.toBeInTheDocument();
	});
});
