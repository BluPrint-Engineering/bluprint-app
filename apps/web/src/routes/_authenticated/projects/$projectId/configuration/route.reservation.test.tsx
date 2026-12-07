import { screen, waitFor, within } from "@testing-library/react";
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

describe("the unidades row", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("the admin reads the reservation and gets Alterar reserva, with no lock line (C1)", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });

		renderAt(CONFIG_PATH);

		const card = await screen.findByRole("region", { name: "Dados da obra" });
		expect(within(card).getByText("Unidades")).toBeInTheDocument();
		expect(
			within(card).getByText("Usa 250 de 400 reservadas"),
		).toBeInTheDocument();
		expect(
			within(card).getByRole("button", { name: "Alterar reserva" }),
		).toBeInTheDocument();
		expect(card).not.toHaveTextContent("foi entregue");
	});

	test("an assistant only reads it, and keeps the rename lock line (C4)", async () => {
		const { handler } = reservationApi({ ...OBRA, role: "assistant" });
		stubApi(signedIn, { api: handler });

		renderAt(CONFIG_PATH);

		const card = await screen.findByRole("region", { name: "Dados da obra" });
		expect(
			within(card).getByText("Usa 250 de 400 reservadas"),
		).toBeInTheDocument();
		expect(
			within(card).queryByRole("button", { name: "Alterar reserva" }),
		).not.toBeInTheDocument();
		expect(
			within(card).getByText(
				"Só o gerente de obra ou o admin da construtora renomeia a obra.",
			),
		).toBeInTheDocument();
	});

	test("a manager only reads it, with no lock line (C4b)", async () => {
		const { handler } = reservationApi({ ...OBRA, role: "manager" });
		const { fetchMock } = stubApi(signedIn, { api: handler });

		renderAt(CONFIG_PATH);

		const card = await screen.findByRole("region", { name: "Dados da obra" });
		expect(
			within(card).getByText("Usa 250 de 400 reservadas"),
		).toBeInTheDocument();
		expect(
			within(card).queryByRole("button", { name: "Alterar reserva" }),
		).not.toBeInTheDocument();
		expect(
			within(card).getByRole("button", { name: "Renomear" }),
		).toBeInTheDocument();
		expect(card).not.toHaveTextContent("Só o gerente");
		expect(
			fetchMock.mock.calls.filter(
				([input]) => String(input) === "/api/organization/units",
			),
		).toEqual([]);
	});

	test.each(["admin", "manager", "assistant"] as const)(
		"a delivered project shows what the %s's obra used, closed (C6)",
		async (role) => {
			const { handler } = reservationApi({
				...OBRA,
				role,
				status: "delivered",
				units: { reserved: 380, used: 380 },
			});
			stubApi(signedIn, { api: handler });

			renderAt(CONFIG_PATH);

			const card = await screen.findByRole("region", {
				name: "Dados da obra",
			});
			expect(within(card).getByText("Usou 380 unidades.")).toBeInTheDocument();
			expect(
				within(card).getByText(
					"A obra foi entregue: o nome e a reserva não podem mais ser alterados.",
				),
			).toBeInTheDocument();
			expect(
				within(card).queryByRole("button", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
		},
	);

	test("reads a single unit in the singular", async () => {
		const { handler } = reservationApi({
			...OBRA,
			units: { reserved: 1, used: 1 },
		});
		stubApi(signedIn, { api: handler });

		renderAt(CONFIG_PATH);

		expect(await screen.findByText("Usa 1 de 1 reservada")).toBeInTheDocument();
	});
});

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
