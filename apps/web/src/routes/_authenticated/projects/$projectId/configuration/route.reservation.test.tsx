import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { CONFIG_PATH, OBRA, reservationApi } from "@/test/reservationSection";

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
