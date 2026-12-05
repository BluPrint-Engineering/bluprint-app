import { PROJECT_NOT_FOUND } from "@bluprint/shared";
import { act, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { problem } from "@/test/renderApp";
import { structureOf, tower } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	createButton,
	describeTower,
	LOCKED,
	OBRA,
	open,
	user,
	wizardApi,
} from "@/test/structureWizard";

describe("structure wizard", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("who may open it", () => {
		test("shows the lock line and the delivered block with the way back, and no wizard, on a delivered project (W15)", async () => {
			const { handler } = wizardApi({
				summary: { ...OBRA, status: "delivered", role: "manager" },
			});
			open(handler);

			expect(await screen.findByText(LOCKED)).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 1, name: "Montar estrutura" }),
			).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: "A obra foi entregue" }),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"A estrutura não pode mais ser alterada. Dá para conferir tudo na fachada e na configuração.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByRole("link", { name: "Voltar para a obra" }),
			).toHaveAttribute("href", `/projects/${OBRA.id}`);
			expect(
				screen.queryByRole("button", { name: "Criar estrutura" }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("textbox", { name: "Primeiro andar" }),
			).not.toBeInTheDocument();
		});

		test("opens the project instead of the wizard when it already has a structure", async () => {
			const { handler, sent } = wizardApi({
				structure: structureOf([tower("Torre A")]),
			});
			const { router } = open(handler);

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(
				screen.queryByRole("heading", { level: 1, name: "Montar estrutura" }),
			).not.toBeInTheDocument();
			expect(sent).toHaveLength(0);
		});

		test("opens the project instead of the delivered block when a delivered project already has a structure", async () => {
			const { handler } = wizardApi({
				summary: { ...OBRA, status: "delivered" },
				structure: structureOf([tower("Torre A")]),
			});
			const { router } = open(handler);

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(
				screen.queryByRole("heading", { level: 1, name: "Montar estrutura" }),
			).not.toBeInTheDocument();
		});

		test("opens from the project home without waiting for the structure again", async () => {
			const { handler } = wizardApi();
			let structureHangs = false;
			open(
				combine(
					(url) =>
						structureHangs &&
						url.pathname === `/api/projects/${OBRA.id}/structure`
							? new Promise<Response>(() => {})
							: undefined,
					handler,
				),
				`/projects/${OBRA.id}`,
			);
			const start = await screen.findByRole("link", {
				name: "Montar estrutura",
			});
			structureHangs = true;
			await user.click(start);

			expect(
				await screen.findByRole("heading", {
					level: 1,
					name: "Montar estrutura",
				}),
			).toBeInTheDocument();
		});

		test("does not reopen the wizard with Back once the structure is created (W10)", async () => {
			const { handler, sent } = wizardApi();
			const { router } = open(handler, `/projects/${OBRA.id}`);
			await user.click(
				await screen.findByRole("link", { name: "Montar estrutura" }),
			);
			await describeTower("3", "01, 04");
			await user.click(await createButton());
			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});

			act(() => router.history.back());

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(
				await screen.findByRole("heading", { name: "Fachada" }),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("heading", { level: 1, name: "Montar estrutura" }),
			).not.toBeInTheDocument();
			expect(sent).toHaveLength(1);
		});

		test("shows the not found page for a project that is not visible", async () => {
			open(
				combine((url) =>
					url.pathname.startsWith("/api/projects/")
						? problem(404, PROJECT_NOT_FOUND)
						: undefined,
				),
			);

			expect(
				await screen.findByRole("heading", { name: "Obra não encontrada" }),
			).toBeInTheDocument();
		});

		test("shows the not found page for a malformed project id", async () => {
			const { handler } = wizardApi();
			open(handler, "/projects/xyz/structure/new");

			expect(
				await screen.findByRole("heading", { name: "Obra não encontrada" }),
			).toBeInTheDocument();
		});
	});
});
