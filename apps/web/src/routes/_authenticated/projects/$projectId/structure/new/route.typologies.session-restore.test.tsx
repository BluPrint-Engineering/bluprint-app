import type { CreateStructure } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { type ApiHandler, json, renderAt } from "@/test/renderApp";
import { expiringServer, signInAgain } from "@/test/sessionExpiry";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { structureApi } from "@/test/structureApi/structure";
import { typologiesApi } from "@/test/structureApi/typologies";
import {
	createCommonType,
	OBRA,
	PATH,
	resetWizardTypologies,
	user,
	wizardApi,
} from "@/test/wizardTypologies";

describe("typologies in the wizard", () => {
	afterEach(resetWizardTypologies);

	test("restores the hall typology and the copy after the session expires, without reopening a dialog", async () => {
		const sent: CreateStructure[] = [];
		const api: ApiHandler = combine(
			(url, init) => {
				if (url.pathname === `/api/projects/${OBRA.id}`) return json(OBRA);
				if (url.pathname === `/api/projects/${OBRA.id}/units`) {
					return json({ reserved: 150, used: 0, remaining: 150 });
				}
				if (
					url.pathname === `/api/projects/${OBRA.id}/structure` &&
					init?.method === "POST"
				) {
					sent.push(JSON.parse(String(init.body)) as CreateStructure);
					return json(
						{ counts: { towers: 1, floors: 1, units: 1, commonAreas: 0 } },
						201,
					);
				}
				return undefined;
			},
			structureApi(OBRA.id, emptyStructure),
			typologiesApi(OBRA.id, { typologies: [] }),
		);
		const server = expiringServer(api);
		renderAt(PATH);
		await user.type(
			await screen.findByRole("textbox", { name: "Primeiro andar" }),
			"1",
		);
		await user.type(screen.getByRole("textbox", { name: "Último andar" }), "1");
		await user.type(screen.getByRole("textbox", { name: "Finais" }), "01");
		await user.click(
			screen.getByRole("checkbox", { name: "Hall em cada andar" }),
		);
		await createCommonType("Hall padrão");
		await user.selectOptions(
			screen.getByRole("combobox", { name: "Tipologia dos halls (opcional)" }),
			"Hall padrão",
		);
		await user.click(
			screen.getByRole("button", { name: "Copiar Tipologia A" }),
		);
		await user.click(screen.getByRole("button", { name: "Copiar" }));
		await screen.findByDisplayValue("Tipologia A (cópia)");

		server.expireNextWrite();
		await user.click(screen.getByRole("button", { name: "Criar estrutura" }));
		await signInAgain();

		expect(
			await screen.findByRole("combobox", {
				name: "Tipologia dos halls (opcional)",
			}),
		).toHaveDisplayValue("Hall padrão");
		expect(screen.getByDisplayValue("Tipologia A (cópia)")).toBeInTheDocument();
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	test("restores three rules with the same finals and floors after the session expires on create", async () => {
		const { handler, sent } = wizardApi();
		const server = expiringServer(handler);
		renderAt(PATH);
		await user.type(
			await screen.findByRole("textbox", { name: "Primeiro andar" }),
			"1",
		);
		await user.type(screen.getByRole("textbox", { name: "Último andar" }), "4");
		await user.type(screen.getByRole("textbox", { name: "Finais" }), "01, 04");
		await user.click(screen.getByRole("button", { name: "Regra" }));
		await user.click(screen.getByRole("button", { name: "Regra" }));
		const pick = async (number: number, ...labels: string[]) => {
			await user.click(
				screen.getByRole("button", { name: `Finais da regra ${number}` }),
			);
			const menu = await screen.findByRole("menu");
			for (const label of labels) {
				await user.click(
					within(menu).getByRole("menuitemcheckbox", { name: label }),
				);
			}
			await user.keyboard("{Escape}");
			await waitFor(() =>
				expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
			);
		};
		await pick(1, "01", "03");
		await pick(2, "02");
		await user.selectOptions(
			screen.getByRole("combobox", { name: "Do andar da regra 2" }),
			"2º",
		);
		await user.selectOptions(
			screen.getByRole("combobox", { name: "Até o andar da regra 2" }),
			"3º",
		);
		await pick(3, "04");

		server.expireNextWrite();
		await user.click(screen.getByRole("button", { name: "Criar estrutura" }));
		await signInAgain();

		expect(
			await screen.findByRole("button", { name: "Finais da regra 3" }),
		).toHaveTextContent("04");
		expect(
			screen.getByRole("button", { name: "Finais da regra 1" }),
		).toHaveTextContent("01 e 03");
		expect(
			screen.getByRole("button", { name: "Finais da regra 2" }),
		).toHaveTextContent("02");
		expect(
			screen.getByRole("combobox", { name: "Do andar da regra 2" }),
		).toHaveDisplayValue("2º");
		expect(
			screen.getByRole("combobox", { name: "Até o andar da regra 2" }),
		).toHaveDisplayValue("3º");
		expect(sent).toHaveLength(0);
	});
});
