import type { ProjectAccessRole } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	CONFIG_PATH,
	card,
	chooseFromMenu,
	createButton,
	field,
	group,
	OBRA,
	openConfiguration,
	row,
	rowsOf,
	tipologiaA,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("Tipologias in two groups (C1)", () => {
	test("lists unit and common-area tipologias apart, each group with its total and in the order they were created", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		expect(
			card().getByText("Unidades e áreas comuns seguem a sua tipologia."),
		).toBeInTheDocument();
		await userEvent.click(
			card().getByRole("button", { name: "Ajuda: Tipologias" }),
		);
		expect(
			card().getByText(
				"O que for mudado num local continua só nele. As disciplinas ficam em cada local, não na tipologia.",
			),
		).toBeVisible();
		expect(group("Unidades").getByText("4 tipologias")).toBeInTheDocument();
		expect(group("Áreas comuns").getByText("4 tipologias")).toBeInTheDocument();
		expect(rowsOf("Unidades")).toEqual([
			"Tipologia A",
			"Tipologia B",
			"Cobertura",
			"Duplex",
		]);
		expect(rowsOf("Áreas comuns")).toEqual([
			"Hall padrão",
			"Corredor",
			"Hall social",
			"Garagem",
		]);
	});

	test("counts rooms and units or common areas, and marks only the unused ones Sem uso", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		expect(
			group("Unidades").getByText("7 cômodos · 44 unidades"),
		).toBeInTheDocument();
		expect(
			group("Unidades").getByText("1 cômodo · 1 unidade"),
		).toBeInTheDocument();
		expect(
			group("Áreas comuns").getByText("3 cômodos · 16 áreas comuns"),
		).toBeInTheDocument();
		expect(
			group("Áreas comuns").getByText("1 cômodo · 1 área comum"),
		).toBeInTheDocument();
		expect(card().getAllByText("Sem uso")).toHaveLength(2);
		expect(within(row("Cobertura")).getByText("Sem uso")).toBeInTheDocument();
		expect(within(row("Corredor")).getByText("Sem uso")).toBeInTheDocument();
		expect(
			within(row("Corredor")).queryByText(/áreas comuns/),
		).not.toBeInTheDocument();
	});

	test("shows both groups empty and both ways to create on a project without tipologias (C8)", async () => {
		const { handler } = typologiesApi({ typologies: [] });
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);

		expect(
			await screen.findByText(
				"Nenhuma tipologia. Elas nascem no assistente, junto com a estrutura, ou aqui.",
			),
		).toBeInTheDocument();
		expect(group("Unidades").getByText("0 tipologias")).toBeInTheDocument();
		expect(group("Áreas comuns").getByText("0 tipologias")).toBeInTheDocument();
		expect(
			group("Unidades").getByText("Nenhuma tipologia de unidade."),
		).toBeInTheDocument();
		expect(
			group("Áreas comuns").getByText("Nenhuma tipologia de área comum."),
		).toBeInTheDocument();
		expect(
			group("Unidades").getByRole("button", { name: "Nova tipologia" }),
		).toBeInTheDocument();
		expect(
			group("Áreas comuns").getByRole("button", {
				name: "Nova tipologia de área comum",
			}),
		).toBeInTheDocument();
		expect(
			card().queryByRole("textbox", { name: "Buscar tipologia" }),
		).not.toBeInTheDocument();
	});

	test("says 1 tipologia in a group of one", async () => {
		const { handler } = typologiesApi({ typologies: [tipologiaA] });
		await openConfiguration(handler);

		expect(group("Unidades").getByText("1 tipologia")).toBeInTheDocument();
		expect(group("Áreas comuns").getByText("0 tipologias")).toBeInTheDocument();
	});

	test("offers Editar cômodos, Renomear and Excluir, disabled while the tipologia is in use", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Tipologia A" }),
		);

		expect(
			(await screen.findAllByRole("menuitem")).map((item) => item.textContent),
		).toEqual(["Editar cômodos", "Copiar", "Renomear", "Excluir (só sem uso)"]);
		expect(
			screen.getByRole("menuitem", { name: "Excluir (só sem uso)" }),
		).toHaveAttribute("aria-disabled", "true");
		await userEvent.keyboard("{Escape}");

		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Hall padrão" }),
		);
		expect(
			await screen.findByRole("menuitem", { name: "Excluir (só sem uso)" }),
		).toHaveAttribute("aria-disabled", "true");
		await userEvent.keyboard("{Escape}");

		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Corredor" }),
		);
		expect(
			await screen.findByRole("menuitem", { name: "Excluir tipologia" }),
		).not.toHaveAttribute("aria-disabled");
	});

	test.each<ProjectAccessRole>(["admin", "manager", "assistant"])(
		"gives the %s the same menus and buttons",
		async (role) => {
			const { handler } = typologiesApi({ summary: { ...OBRA, role } });
			await openConfiguration(handler);

			expect(
				card()
					.getAllByRole("button", { name: /^Ações da / })
					.map((button) => button.getAttribute("aria-label")),
			).toEqual([
				"Ações da Tipologia A",
				"Ações da Tipologia B",
				"Ações da Cobertura",
				"Ações da Duplex",
				"Ações da Hall padrão",
				"Ações da Corredor",
				"Ações da Hall social",
				"Ações da Garagem",
			]);
			expect(createButton("Nova tipologia")).toBeInTheDocument();
			expect(createButton("Nova tipologia de área comum")).toBeInTheDocument();
			await chooseFromMenu("Tipologia B", "Editar cômodos");
			expect(field()).toBeInTheDocument();
		},
	);

	test("lists Tipologias in the side navigation", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		const nav = screen.getByRole("navigation", {
			name: "Seções da configuração",
		});

		expect(
			within(nav)
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual([
			"Dados da obra",
			"Status da obra",
			"Estrutura",
			"Tipologias",
			"Empresas",
		]);
	});

	test("keeps the frame while the tipologias load and offers another try when they fail", async () => {
		let failing = true;
		const { handler } = typologiesApi();
		stubApi(signedIn, {
			api: (url, init) =>
				failing && url.pathname === `/api/projects/${OBRA.id}/typologies`
					? problem(500, "INTERNAL_ERROR")
					: handler(url, init),
		});
		renderAt(CONFIG_PATH);
		const retry = await screen.findByRole("button", {
			name: "Tentar de novo",
		});

		failing = false;
		await userEvent.click(retry);

		expect(await screen.findByText("Tipologia A")).toBeInTheDocument();
	});
});
