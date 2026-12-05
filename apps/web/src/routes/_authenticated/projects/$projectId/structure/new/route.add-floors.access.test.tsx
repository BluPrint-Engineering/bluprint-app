import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import {
	LOCKED,
	OBRA,
	open,
	pathFor,
	scenario,
	user,
} from "@/test/structureWizard";

describe("adding floors to a tower (W9)", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("who may open it", () => {
		test("shows the lock line and the delivered block, and no wizard, on a delivered project", async () => {
			const { handler, towerB } = scenario({
				summary: { ...OBRA, status: "delivered" },
			});
			open(handler, pathFor(towerB.id));

			expect(await screen.findByText(LOCKED)).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: "A obra foi entregue" }),
			).toBeInTheDocument();
			expect(
				screen.getByRole("link", { name: "Voltar para a obra" }),
			).toHaveAttribute("href", `/projects/${OBRA.id}`);
			expect(
				screen.getByRole("heading", {
					level: 1,
					name: "Adicionar andares à Torre B",
				}),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("textbox", { name: "Último andar" }),
			).not.toBeInTheDocument();
		});

		test("opens the project when the tower does not exist", async () => {
			const { handler } = scenario();
			const { router } = open(
				handler,
				pathFor("0190a000-0000-7000-8000-00000000ffff"),
			);

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(
				screen.queryByRole("heading", { level: 1, name: /Adicionar andares/ }),
			).not.toBeInTheDocument();
		});

		test("opens the project when the tower is not an id, as it does without one", async () => {
			const { handler } = scenario();
			const { router } = open(
				handler,
				`/projects/${OBRA.id}/structure/new?tower=Torre%20B`,
			);

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
		});

		test("shows the failure and loads again when the tipologias do not load", async () => {
			const { handler, towerB } = scenario();
			let broken = true;
			open(
				combine(
					(url) =>
						broken && url.pathname === `/api/projects/${OBRA.id}/typologies`
							? json({}, 500)
							: undefined,
					handler,
				),
				pathFor(towerB.id),
			);

			expect(
				await screen.findByText("Não foi possível carregar a torre"),
			).toBeInTheDocument();
			broken = false;
			await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

			expect(
				await screen.findByRole("textbox", { name: "Último andar" }),
			).toBeInTheDocument();
		});
	});
});
