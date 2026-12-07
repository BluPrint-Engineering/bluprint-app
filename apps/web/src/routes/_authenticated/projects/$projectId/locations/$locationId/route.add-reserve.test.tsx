import { PROJECT_NOT_FOUND } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	build,
	EXHAUSTED,
	obra,
	pathOf,
	sectionOf,
	user,
} from "@/test/locationAdd";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";

describe("the reserva is over", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test.each([["manager" as const], ["assistant" as const]])(
		"keeps the row, disabled, and tells a %s to ask the admin (F5)",
		async (role) => {
			const { ninth, several } = build();
			stubApi(signedIn, {
				api: writableApi(obra(role), several, { remaining: 0 }).handler,
			});

			renderAt(pathOf(ninth.id));

			const row = await screen.findByRole("button", {
				name: "Adicionar unidade",
			});
			await waitFor(() => expect(row).toHaveAttribute("aria-disabled", "true"));
			expect(row).toHaveAccessibleDescription(
				"A reserva da obra acabou. Fale com o admin da construtora.",
			);
			expect(
				screen.queryByRole("button", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
		},
	);

	test("stops the common-area row too, so nothing is sent that the server refuses (L8b)", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 0 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		const row = await screen.findByRole("button", {
			name: "Adicionar área comum",
		});
		await waitFor(() => expect(row).toHaveAttribute("aria-disabled", "true"));
		expect(row).toHaveAccessibleDescription(
			"A reserva da obra acabou. Fale com o admin da construtora.",
		);
		await user.click(row);
		expect(
			screen.queryByRole("textbox", { name: "Adicionar área comum" }),
		).not.toBeInTheDocument();
		expect(api.created).toEqual([]);
	});

	test("brings the row back on a background refetch without moving focus to it", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra("admin"), several, { remaining: 0 });
		stubApi(signedIn, { api: api.handler });
		const { queryClient } = renderAt(pathOf(ninth.id));
		const row = await screen.findByRole("button", {
			name: "Adicionar unidade",
		});
		await waitFor(() => expect(row).toHaveAttribute("aria-disabled", "true"));

		api.state.units.remaining = 5;
		await queryClient.refetchQueries({
			queryKey: ["structure", obra().id, "units"],
		});

		const restored = await screen.findByRole("button", {
			name: "Adicionar unidade",
		});
		await waitFor(() => expect(restored).not.toHaveAttribute("aria-disabled"));
		expect(restored).not.toHaveFocus();
		expect(document.body).toHaveFocus();
	});

	test("does not move focus on a later background refetch when the read after a save failed", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra("admin"), several, { remaining: 0 });
		const unitsPath = `/api/projects/${obra().id}/units`;
		let failedReads = 0;
		let failReads = false;
		stubApi(signedIn, {
			api: (url, init) => {
				if (failReads && url.pathname === unitsPath && !init?.method) {
					failedReads += 1;
					return problem(404, PROJECT_NOT_FOUND);
				}
				return api.handler(url, init);
			},
		});
		const { queryClient } = renderAt(pathOf(ninth.id));
		const row = await screen.findByRole("button", {
			name: "Adicionar unidade",
		});
		await waitFor(() => expect(row).toHaveAttribute("aria-disabled", "true"));
		await user.click(
			within(sectionOf("Unidades")).getByRole("button", {
				name: "Alterar reserva",
			}),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Alterar reserva",
		});
		const units = within(dialog).getByRole("textbox", {
			name: "Unidades reservadas",
		});
		await user.clear(units);
		await user.type(units, "130");
		await waitFor(() =>
			expect(
				within(dialog).getByRole("button", { name: "Salvar" }),
			).toBeEnabled(),
		);
		failReads = true;
		await user.click(within(dialog).getByRole("button", { name: "Salvar" }));
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Alterar reserva" }),
			).not.toBeInTheDocument(),
		);
		await waitFor(() => expect(failedReads).toBeGreaterThan(0));
		await waitFor(() =>
			expect(
				queryClient.getQueryState(["structure", obra().id, "units"])?.status,
			).toBe("error"),
		);
		failReads = false;
		(document.activeElement as HTMLElement | null)?.blur();

		await queryClient.refetchQueries({
			queryKey: ["structure", obra().id, "units"],
		});

		const restored = await screen.findByRole("button", {
			name: "Adicionar unidade",
		});
		await waitFor(() => expect(restored).not.toHaveAttribute("aria-disabled"));
		expect(restored).not.toHaveFocus();
		expect(document.body).toHaveFocus();
	});

	test("gives the admin the link to change the reserva, and brings the row back once it grows (F5b)", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra("admin"), several, { remaining: 0 }).handler,
		});
		renderAt(pathOf(ninth.id));
		const row = await screen.findByRole("button", {
			name: "Adicionar unidade",
		});
		await waitFor(() => expect(row).toHaveAttribute("aria-disabled", "true"));
		expect(row).toHaveAccessibleDescription(
			"A reserva da obra acabou. Alterar reserva",
		);

		await user.click(
			within(sectionOf("Unidades")).getByRole("button", {
				name: "Alterar reserva",
			}),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Alterar reserva",
		});
		const units = within(dialog).getByRole("textbox", {
			name: "Unidades reservadas",
		});
		await user.clear(units);
		await user.type(units, "130");
		await waitFor(() =>
			expect(
				within(dialog).getByRole("button", { name: "Salvar" }),
			).toBeEnabled(),
		);
		await user.click(within(dialog).getByRole("button", { name: "Salvar" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Alterar reserva" }),
			).not.toBeInTheDocument(),
		);
		const restored = await screen.findByRole("button", {
			name: "Adicionar unidade",
		});
		await waitFor(() => expect(restored).not.toHaveAttribute("aria-disabled"));
		expect(restored).not.toHaveAccessibleDescription(
			expect.stringContaining(EXHAUSTED),
		);
		expect(
			screen.queryByRole("button", { name: "Alterar reserva" }),
		).not.toBeInTheDocument();
		await waitFor(() => expect(restored).toHaveFocus());
	});
});
