import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	CONFIG_PATH,
	OBRA,
	openDialog,
	reservationApi,
} from "@/test/reservationSection";

describe("the link to Alterar reserva", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("opens the dialog on arrival and closing it clears the address", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });

		const { router } = renderAt(`${CONFIG_PATH}?reserva=alterar`);
		const dialog = await screen.findByRole("dialog", {
			name: "Alterar reserva",
		});
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Cancelar" }),
		);

		await waitFor(() => {
			expect(
				screen.queryByRole("dialog", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
		});
		expect(router.state.location.search).toEqual({});
		expect(router.history.canGoBack()).toBe(false);
	});

	test("opening it from the button puts it in the address", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		const { router } = renderAt(CONFIG_PATH);

		await openDialog();

		expect(router.state.location.search).toEqual({ reserva: "alterar" });
	});

	test("closing it after opening it from the button leaves nothing for Back to reopen", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		const { router } = renderAt(CONFIG_PATH);
		const dialog = await openDialog();

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Cancelar" }),
		);

		await waitFor(() => {
			expect(router.state.location.search).toEqual({});
		});
		expect(router.history.canGoBack()).toBe(false);
		expect(
			screen.queryByRole("dialog", { name: "Alterar reserva" }),
		).not.toBeInTheDocument();
	});

	test("does nothing for a manager who follows it", async () => {
		const { handler } = reservationApi({ ...OBRA, role: "manager" });
		stubApi(signedIn, { api: handler });

		renderAt(`${CONFIG_PATH}?reserva=alterar`);

		await screen.findByRole("region", { name: "Dados da obra" });
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});
