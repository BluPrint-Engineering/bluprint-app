import { cleanup, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { structureDraftKey } from "@/features/structure";
import { json, signedIn } from "@/test/renderApp";
import { structureOf, tower } from "@/test/structureApi/builders";
import {
	changeInOtherTab,
	countsOf,
	createButton,
	describeTower,
	OBRA,
	open,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";

describe("structure wizard", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("on the desktop", () => {
		test("finds a creation whose response was lost after reopening", async () => {
			const { handler, sent, created } = wizardApi({
				createAndLoseResponse: true,
			});
			open(handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");
			cleanup();
			const { router } = open(handler);
			await waitFor(() =>
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`),
			);
			expect(sent).toHaveLength(1);
			expect(created).toHaveLength(1);
			expect(
				created[0]?.locations
					.filter((location) => location.type === "floor")
					.map((location) => location.name),
			).toEqual(["Térreo", "1º andar", "2º andar"]);
			expect(
				localStorage.getItem(structureDraftKey(signedIn.user.id, OBRA.id)),
			).toBeNull();
		});

		test("checks a pending attempt before showing a delivered project", async () => {
			const first = wizardApi({
				create: () => Promise.reject(new TypeError("offline")),
			});
			open(first.handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");
			const id = first.sent[0]?.locations[0]?.id;
			if (!id) throw new Error("missing first location");
			cleanup();
			const delivered = wizardApi({
				summary: { ...OBRA, status: "delivered" },
				structure: structureOf([{ ...tower("Torre A"), id }]),
			});
			const { router } = open(delivered.handler);
			await waitFor(() =>
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`),
			);
			expect(
				localStorage.getItem(structureDraftKey(signedIn.user.id, OBRA.id)),
			).toBeNull();
			expect(
				await screen.findByText("Estrutura criada: 1 torre e 4 unidades."),
			).toBeInTheDocument();
		});

		test("checks a lost response before retrying with the same ids", async () => {
			const { handler, sent } = wizardApi({
				create: (body, attempt) =>
					attempt === 1
						? Promise.reject(new TypeError("offline"))
						: json({ counts: countsOf(body) }, 201),
			});
			open(handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			expect(
				await screen.findByText("Não foi possível confirmar"),
			).toBeInTheDocument();
			expect(
				screen.getByRole("textbox", { name: "Último andar" }),
			).toBeDisabled();
			await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
			await waitFor(() => expect(sent).toHaveLength(2));
			expect(sent[1]).toEqual(sent[0]);
		});

		test("keeps editing locked when the attempt cannot be checked", async () => {
			const { handler } = wizardApi({
				create: () => Promise.reject(new TypeError("offline")),
				lookup: () => Promise.reject(new TypeError("offline")),
			});
			open(handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");
			await user.click(screen.getByRole("button", { name: "Voltar a editar" }));
			expect(
				await screen.findByText(
					"Ainda sem conexão. Para editar, o app precisa confirmar antes que nada foi criado.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByRole("textbox", { name: "Último andar" }),
			).toBeDisabled();
		});

		test("checks before editing and creates only the revised floors", async () => {
			const { handler, sent } = wizardApi({
				create: (body, attempt) =>
					attempt === 1
						? Promise.reject(new TypeError("offline"))
						: json({ counts: countsOf(body) }, 201),
			});
			open(handler);
			await describeTower("4", "01, 02");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");
			await user.click(screen.getByRole("button", { name: "Voltar a editar" }));
			await waitFor(() =>
				expect(
					screen.getByRole("textbox", { name: "Último andar" }),
				).toBeEnabled(),
			);
			await typeInto("Último andar", "2");
			await user.click(await createButton());
			await waitFor(() => expect(sent).toHaveLength(2));
			expect(
				sent[1]?.locations
					.filter((location) => location.type === "floor")
					.map((location) => location.name),
			).toEqual(["Térreo", "1º andar", "2º andar"]);
			expect(sent[1]?.locations[0]?.id).not.toEqual(sent[0]?.locations[0]?.id);
		});

		test("finishes a creation that answers after another tab changed the draft", async () => {
			let succeed: () => void = () => {};
			const { handler, sent } = wizardApi({
				create: (body) =>
					new Promise((resolve) => {
						succeed = () => resolve(json({ counts: countsOf(body) }, 201));
					}),
			});
			const { router } = open(handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			await screen.findByRole("button", { name: "Criando estrutura…" });
			changeInOtherTab();
			expect(
				await screen.findByText("Este rascunho mudou em outra aba"),
			).toBeInTheDocument();
			expect(
				screen.getByRole("button", { name: "Carregar a versão mais recente" }),
			).toBeDisabled();

			succeed();

			await waitFor(() =>
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`),
			);
			expect(
				await screen.findByText("Estrutura criada: 1 torre e 4 unidades."),
			).toBeInTheDocument();
			expect(
				screen.getByRole("link", { name: "Ver tipologias" }),
			).toBeVisible();
			expect(sent).toHaveLength(1);
			expect(
				localStorage.getItem(structureDraftKey(signedIn.user.id, OBRA.id)),
			).toBeNull();
		});

		test("offers only the latest version once another tab changed a draft whose answer was lost", async () => {
			const { handler, sent } = wizardApi({
				create: () => Promise.reject(new TypeError("offline")),
			});
			open(handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");

			changeInOtherTab();

			await screen.findByText("Este rascunho mudou em outra aba");
			expect(
				screen.queryByRole("button", { name: "Tentar de novo" }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Voltar a editar" }),
			).not.toBeInTheDocument();
			await user.click(
				screen.getByRole("button", { name: "Carregar a versão mais recente" }),
			);

			expect(
				await screen.findByText("Rascunho restaurado"),
			).toBeInTheDocument();
			expect(
				screen.getByRole("textbox", { name: "Último andar" }),
			).not.toBeDisabled();
			expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"9",
			);
			expect(sent).toHaveLength(1);
		});

		test("offers the latest version once a check that finds nothing returns in a stale tab", async () => {
			let release: () => void = () => {};
			const { handler, sent } = wizardApi({
				create: () => Promise.reject(new TypeError("offline")),
				lookup: (served) =>
					new Promise((resolve) => {
						release = () => resolve(served());
					}),
			});
			open(handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");
			await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
			await screen.findByRole("button", { name: "Conferindo…" });
			changeInOtherTab();
			await screen.findByText("Este rascunho mudou em outra aba");
			expect(
				screen.getByRole("button", { name: "Carregar a versão mais recente" }),
			).toBeDisabled();

			release();

			await waitFor(() =>
				expect(
					screen.getByRole("button", {
						name: "Carregar a versão mais recente",
					}),
				).toBeEnabled(),
			);
			expect(sent).toHaveLength(1);
		});

		test("finishes a creation that the check finds after another tab changed the draft", async () => {
			let release: () => void = () => {};
			const { handler, sent, created } = wizardApi({
				createAndLoseResponse: true,
				lookup: (served) =>
					new Promise((resolve) => {
						release = () => resolve(served());
					}),
			});
			const { router } = open(handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");
			await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
			await screen.findByRole("button", { name: "Conferindo…" });
			changeInOtherTab();
			await screen.findByText("Este rascunho mudou em outra aba");
			expect(
				screen.getByRole("button", { name: "Carregar a versão mais recente" }),
			).toBeDisabled();

			release();

			await waitFor(() =>
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`),
			);
			expect(
				await screen.findByText("Estrutura criada: 1 torre e 4 unidades."),
			).toBeInTheDocument();
			expect(sent).toHaveLength(1);
			expect(created).toHaveLength(1);
			expect(
				localStorage.getItem(structureDraftKey(signedIn.user.id, OBRA.id)),
			).toBeNull();
		});

		test("finishes a creation that the delivered project's check finds after another tab changed the draft", async () => {
			const first = wizardApi({
				create: () => Promise.reject(new TypeError("offline")),
			});
			open(first.handler);
			await describeTower("2", "01, 02");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");
			const id = first.sent[0]?.locations[0]?.id;
			if (!id) throw new Error("missing first location");
			cleanup();
			let release: () => void = () => {};
			const delivered = wizardApi({
				summary: { ...OBRA, status: "delivered" },
				structure: structureOf([{ ...tower("Torre A"), id }]),
				lookup: (served) =>
					new Promise((resolve) => {
						release = () => resolve(served());
					}),
			});
			const { router } = open(delivered.handler);
			await screen.findByText("Conferindo se a estrutura foi criada…");
			changeInOtherTab();
			await screen.findByText("Este rascunho mudou em outra aba");

			release();

			await waitFor(() =>
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`),
			);
			expect(
				await screen.findByText("Estrutura criada: 1 torre e 4 unidades."),
			).toBeInTheDocument();
			expect(
				screen.getByRole("link", { name: "Ver tipologias" }),
			).toBeVisible();
			expect(
				localStorage.getItem(structureDraftKey(signedIn.user.id, OBRA.id)),
			).toBeNull();
		});
	});
});
