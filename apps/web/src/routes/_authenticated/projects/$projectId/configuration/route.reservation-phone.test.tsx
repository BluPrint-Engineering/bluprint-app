import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	CONFIG_PATH,
	OBRA,
	openDialog,
	reservationApi,
	typeUnits,
} from "@/test/reservationSection";
import { setViewport } from "@/test/viewport";

describe("Alterar reserva on a phone", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	test("opens as a sheet with the same field and saves", async () => {
		setViewport("phone");
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		await typeUnits(dialog, "450");

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);

		expect(
			await screen.findByText("Reserva de Casa Moinhos: 450 unidades."),
		).toBeInTheDocument();
	});
});
