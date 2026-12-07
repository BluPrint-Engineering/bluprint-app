import {
	NO_UNITS_LEFT,
	PROJECT_DELIVERED,
	RESERVATION_BELOW_USED,
} from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	CONFIG_PATH,
	figure,
	OBRA,
	openDialog,
	reservationApi,
	reservationRequests,
	SAVE_FAILED,
	typeUnits,
	UNITS_FAILED,
} from "@/test/reservationSection";

describe("Alterar reserva", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	test("opens with the reservation, the context line and the untouched figures (C7a)", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);

		const dialog = await openDialog();

		expect(
			within(dialog).getByText(
				"A obra usa 250 unidades. A construtora tem 150 livres.",
			),
		).toBeInTheDocument();
		const field = within(dialog).getByRole("textbox", {
			name: "Unidades reservadas",
		});
		expect(field).toHaveValue("400");
		expect(field).toHaveFocus();
		expect(figure(dialog, "Restam na obra")).toHaveTextContent("150");
		expect(figure(dialog, "Livres na construtora")).toHaveTextContent("150");
		expect(dialog).not.toHaveTextContent("Antes");
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeEnabled();
	});

	test("moves both figures with every keystroke and shows the Antes line (C7a2)", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();

		await typeUnits(dialog, "450");

		expect(figure(dialog, "Restam na obra")).toHaveTextContent("200");
		expect(figure(dialog, "Restam na obra")).toHaveTextContent("Antes: 150");
		expect(figure(dialog, "Livres na construtora")).toHaveTextContent("100");
		expect(figure(dialog, "Livres na construtora")).toHaveTextContent(
			"Antes: 150",
		);
	});

	test("explains a value below the usadas once the field loses focus, and clears it when fixed (C7b)", async () => {
		const { handler } = reservationApi(OBRA);
		const { fetchMock } = stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();

		const field = await typeUnits(dialog, "200");
		expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
		expect(figure(dialog, "Restam na obra")).toHaveTextContent("–");
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeDisabled();
		await userEvent.tab();

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			"A obra já usa 250 unidades. A reserva não pode ficar abaixo disso.",
		);
		expect(field).toHaveAttribute("aria-invalid", "true");
		await userEvent.clear(field);
		await userEvent.type(field, "300");
		expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
		expect(reservationRequests(fetchMock)).toEqual([]);
	});

	test("explains a value above the livres on Enter, with the Livres figure at – (C7c)", async () => {
		const { handler } = reservationApi(OBRA);
		const { fetchMock } = stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();

		await typeUnits(dialog, "551{Enter}");

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			"Só há 150 unidades livres.",
		);
		expect(figure(dialog, "Livres na construtora")).toHaveTextContent("–");
		expect(figure(dialog, "Restam na obra")).toHaveTextContent("301");
		expect(reservationRequests(fetchMock)).toEqual([]);
	});

	test("accepts exactly the usadas and exactly the reservation plus the livres", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();

		await typeUnits(dialog, "250");
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeEnabled();
		expect(figure(dialog, "Restam na obra")).toHaveTextContent("0");
		await typeUnits(dialog, "550");
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeEnabled();
		expect(figure(dialog, "Livres na construtora")).toHaveTextContent("0");
	});

	test("an empty field shows no error, both figures at – and Salvar disabled", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();

		await typeUnits(dialog, "");

		expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
		expect(figure(dialog, "Restam na obra")).toHaveTextContent("–");
		expect(figure(dialog, "Livres na construtora")).toHaveTextContent("–");
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeDisabled();
	});

	test("keeps only digits in the field", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();

		const field = await typeUnits(dialog, "4a5,0");

		expect(field).toHaveValue("450");
	});

	test("shows Salvando… with the field and Cancelar locked, and Escape does nothing (C7d)", async () => {
		const { handler } = reservationApi(OBRA, {
			patch: () => new Promise(() => {}),
		});
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		const field = await typeUnits(dialog, "450");

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);

		const saving = await within(dialog).findByRole("button", {
			name: /Salvando/,
		});
		expect(saving).toBeDisabled();
		expect(saving).toHaveTextContent("Salvando…");
		expect(field).toBeDisabled();
		expect(
			within(dialog).getByRole("button", { name: "Cancelar" }),
		).toBeDisabled();
		await userEvent.keyboard("{Escape}");
		expect(
			screen.getByRole("dialog", { name: "Alterar reserva" }),
		).toBeInTheDocument();
	});

	async function saveThenGoBack() {
		let answer: (response: Response | Promise<Response>) => void = () => {};
		const answered = new Promise<Response>((resolve) => {
			answer = resolve;
		});
		const { handler, state } = reservationApi(OBRA, {
			patch: async (reserved) => {
				const response = await answered;
				if (response.ok) {
					state.current = {
						...state.current,
						units: { ...state.current.units, reserved },
					};
					return json(state.current);
				}
				return response;
			},
		});
		stubApi(signedIn, { api: handler });
		const { router } = renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		await typeUnits(dialog, "450");
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);
		await within(dialog).findByRole("button", { name: /Salvando/ });

		router.history.back();

		await waitFor(() => {
			expect(
				screen.queryByRole("dialog", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
		});
		return answer;
	}

	test("Back during a save still toasts the saved reservation", async () => {
		const answer = await saveThenGoBack();

		answer(json({}));

		expect(
			await screen.findByText("Reserva de Casa Moinhos: 450 unidades."),
		).toBeInTheDocument();
		const card = screen.getByRole("region", { name: "Dados da obra" });
		expect(
			await within(card).findByText("Usa 250 de 450 reservadas"),
		).toBeInTheDocument();
	});

	test("Back during a save toasts the server's refusal", async () => {
		const answer = await saveThenGoBack();

		answer(problem(409, NO_UNITS_LEFT, { requested: 50, available: 40 }));

		expect(
			await screen.findByText(
				"A reserva não foi alterada. Só há 40 unidades livres.",
			),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("dialog", { name: "Alterar reserva" }),
		).not.toBeInTheDocument();
	});

	test("Back during a save toasts a network failure", async () => {
		const answer = await saveThenGoBack();

		answer(json({}, 500));

		expect(await screen.findByText(SAVE_FAILED)).toBeInTheDocument();
	});

	test("saves, closes, updates the row and toasts (C7e)", async () => {
		const { handler } = reservationApi(OBRA);
		const { fetchMock } = stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		await typeUnits(dialog, "450");

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);

		await waitFor(() => {
			expect(
				screen.queryByRole("dialog", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
		});
		const card = screen.getByRole("region", { name: "Dados da obra" });
		expect(
			await within(card).findByText("Usa 250 de 450 reservadas"),
		).toBeInTheDocument();
		expect(
			await screen.findByText("Reserva de Casa Moinhos: 450 unidades."),
		).toBeInTheDocument();
		const [[input, init]] = reservationRequests(fetchMock) as [
			[RequestInfo, RequestInit],
		];
		expect(init.method).toBe("PATCH");
		expect(String(input)).toBe(`/api/projects/${OBRA.id}/units`);
		expect(JSON.parse(String(init.body))).toEqual({ reserved: 450 });
		expect(
			screen.getByRole("button", { name: "Alterar reserva" }),
		).toHaveFocus();
	});

	test("refetches the livres and the project list after saving", async () => {
		const { handler } = reservationApi(OBRA);
		const { fetchMock } = stubApi(signedIn, { api: handler });
		const { router } = renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		await typeUnits(dialog, "450");
		const unitsReads = () =>
			fetchMock.mock.calls.filter(
				([input]) => String(input) === "/api/organization/units",
			).length;
		const before = unitsReads();

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);
		await screen.findByText("Reserva de Casa Moinhos: 450 unidades.");
		await userEvent.click(
			screen.getByRole("button", { name: "Alterar reserva" }),
		);

		const reopened = await screen.findByRole("dialog", {
			name: "Alterar reserva",
		});
		await waitFor(() => {
			expect(unitsReads()).toBeGreaterThan(before);
		});
		expect(
			await within(reopened).findByText(
				"A obra usa 250 unidades. A construtora tem 100 livres.",
			),
		).toBeInTheDocument();
		expect(router.state.location.pathname).toBe(CONFIG_PATH);
	});

	test("Cancelar closes without sending anything and the next opening starts from the reservation", async () => {
		const { handler } = reservationApi(OBRA);
		const { fetchMock } = stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		await typeUnits(dialog, "451");

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Cancelar" }),
		);
		await waitFor(() => {
			expect(
				screen.queryByRole("dialog", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
		});
		const reopened = await openDialog();

		expect(
			within(reopened).getByRole("textbox", { name: "Unidades reservadas" }),
		).toHaveValue("400");
		expect(reservationRequests(fetchMock)).toEqual([]);
	});

	test("Escape closes it", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		await openDialog();

		await userEvent.keyboard("{Escape}");

		await waitFor(() => {
			expect(
				screen.queryByRole("dialog", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
		});
	});

	test("shows the server's usadas under the field when the project grew meanwhile, keeping the number (C7b)", async () => {
		const { handler } = reservationApi(OBRA, {
			patch: () => problem(409, RESERVATION_BELOW_USED, { used: 320 }),
		});
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		const field = await typeUnits(dialog, "300");

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			"A obra já usa 320 unidades. A reserva não pode ficar abaixo disso.",
		);
		expect(field).toHaveValue("300");
		expect(field).toBeEnabled();
	});

	test("shows the server's livres under the field when someone reserved first, keeping the number (C7c)", async () => {
		const { handler } = reservationApi(OBRA, {
			patch: () =>
				problem(409, NO_UNITS_LEFT, { requested: 150, available: 40 }),
		});
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		const field = await typeUnits(dialog, "550");

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			"Só há 40 unidades livres.",
		);
		expect(field).toHaveValue("550");
	});

	test("closes and shows the obra closed when it was delivered meanwhile (C6)", async () => {
		const { handler, state } = reservationApi(OBRA, {
			patch: () => {
				state.current = {
					...state.current,
					status: "delivered",
					units: { reserved: 250, used: 250 },
				};
				return problem(409, PROJECT_DELIVERED);
			},
		});
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		await typeUnits(dialog, "450");

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);

		expect(await screen.findByText("Usou 250 unidades.")).toBeInTheDocument();
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Alterar reserva" }),
		).not.toBeInTheDocument();
	});

	test("keeps the dialog and the number on a network failure, then saves on the next try", async () => {
		let failing = true;
		const { handler, state } = reservationApi(OBRA, {
			patch: (reserved) => {
				if (failing) return json({}, 500);
				state.current = {
					...state.current,
					units: { ...state.current.units, reserved },
				};
				return json(state.current);
			},
		});
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();
		const field = await typeUnits(dialog, "450");

		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			SAVE_FAILED,
		);
		expect(field).toHaveValue("450");
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeEnabled();
		failing = false;
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar" }),
		);
		await waitFor(() => {
			expect(
				screen.queryByRole("dialog", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
		});
	});

	test("while the livres load it shows a skeleton and Salvar stays disabled", async () => {
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, {
			api: (url, init) =>
				url.pathname === "/api/organization/units"
					? new Promise(() => {})
					: handler(url, init),
		});
		renderAt(CONFIG_PATH);

		const dialog = await openDialog();

		expect(dialog).not.toHaveTextContent("livres.");
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeDisabled();
	});

	test("explains when the livres fail to load, keeps Salvar disabled and loads them on Tentar de novo", async () => {
		let failing = true;
		const { handler } = reservationApi(OBRA);
		stubApi(signedIn, {
			api: (url, init) =>
				failing && url.pathname === "/api/organization/units"
					? json({}, 500)
					: handler(url, init),
		});
		renderAt(CONFIG_PATH);
		const dialog = await openDialog();

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			UNITS_FAILED,
		);
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeDisabled();
		failing = false;
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Tentar de novo" }),
		);

		expect(
			await within(dialog).findByText(
				"A obra usa 250 unidades. A construtora tem 150 livres.",
			),
		).toBeInTheDocument();
		expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
		expect(
			within(dialog).getByRole("button", { name: "Salvar" }),
		).toBeEnabled();
	});
});
