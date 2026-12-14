import { PROJECT_DELIVERED } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { build, obra, pathOf, user } from "@/test/locationAdd";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";

const LOCKED = "A obra foi entregue: a estrutura não pode mais ser alterada.";

describe("a delivered obra", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("shows no add row and no menu, only the lock line", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra("admin", true), several, { remaining: 0 }).handler,
		});

		renderAt(pathOf(ninth.id));

		expect(await screen.findByText(LOCKED)).toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).queryByRole("button", {
				name: (name) => !name.startsWith("Ajuda:"),
			}),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^Ações/ }),
		).not.toBeInTheDocument();
	});

	test("turns read-only when a write answers PROJECT_DELIVERED", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			create: () => {
				api.state.summary = obra("manager", true);
				return problem(409, PROJECT_DELIVERED);
			},
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		await user.keyboard("{Enter}");

		expect(await screen.findByText(LOCKED)).toBeInTheDocument();
		await waitFor(() => {
			expect(
				screen.queryByRole("button", { name: "Adicionar unidade" }),
			).not.toBeInTheDocument();
		});
		expect(
			screen.queryByRole("textbox", { name: "Adicionar unidade" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^Ações/ }),
		).not.toBeInTheDocument();
	});
});
