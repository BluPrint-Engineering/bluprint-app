import { type CreateStructure, LOCATION_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { nth } from "@/test/nth";
import { json, problem } from "@/test/renderApp";
import {
	balance,
	checkHall,
	countsOf,
	createButton,
	describeTower,
	hallCheckbox,
	OBRA,
	open,
	rangeRegion,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";

describe("structure wizard", { timeout: 30_000 }, () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("on the desktop", () => {
		test("opens with the band, one tower, both sections and an empty preview (W1)", async () => {
			const { handler } = wizardApi();
			open(handler);

			expect(
				await screen.findByRole("heading", {
					level: 1,
					name: "Montar estrutura",
				}),
			).toBeInTheDocument();
			expect(
				screen.getByText("Casa Moinhos · nada é salvo antes de criar"),
			).toBeInTheDocument();
			expect(
				screen.getByRole("link", { name: "Casa Moinhos" }),
			).toHaveAttribute("href", `/projects/${OBRA.id}`);
			for (const name of [
				"Torres e andares",
				"Áreas comuns",
				"Tipologias",
				"Prévia",
			]) {
				expect(
					screen.getByRole("heading", { level: 2, name }),
				).toBeInTheDocument();
			}
			expect(
				screen.getByText("1 torre · 0 andares · 0 unidades"),
			).toBeInTheDocument();
			await user.click(
				screen.getByRole("button", { name: "Ajuda: Torres e andares" }),
			);
			expect(
				screen.getByText(
					"Uma torre nova começa igual à anterior, sem o Hall em cada andar. Com uma torre só, ela não aparece na navegação: a obra abre direto na fachada. Depois de criar, qualquer nome se troca na própria unidade.",
				),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("textbox", { name: "Nome" }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByText(/Cada torre com as suas faixas/),
			).not.toBeInTheDocument();
			expect(
				screen.getByText("Andar fora de uma faixa não existe."),
			).toBeInTheDocument();
			const range = within(rangeRegion(1));
			expect(
				range.getByRole("textbox", { name: "Primeiro andar" }),
			).toHaveValue("");
			expect(range.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"",
			);
			const finals = range.getByRole("textbox", { name: "Finais" });
			expect(finals).toHaveValue("");
			expect(finals).toHaveAttribute("placeholder", "Ex.: 01, 02");
			expect(finals).toHaveAccessibleDescription(
				"Separe os finais com vírgula e espaço.",
			);
			expect(
				range.getByText("Preencha a faixa para ver as unidades."),
			).toBeInTheDocument();
			expect(
				range.queryByRole("button", { name: "Tirar a faixa 1" }),
			).not.toBeInTheDocument();
			expect(
				screen.getByText("Total: 0 unidades em 0 andares"),
			).toBeInTheDocument();
			expect(
				screen.getByRole("checkbox", { name: "Térreo sem unidades" }),
			).toBeChecked();
			expect(
				screen.getByRole("checkbox", { name: "Térreo sem unidades" }),
			).toHaveAccessibleDescription("Com hall de entrada");
			expect(hallCheckbox()).not.toBeChecked();
			expect(hallCheckbox()).toHaveAccessibleDescription(
				"Cada um usa 1 da reserva.",
			);
			expect(screen.getByText("Vale para a obra toda.")).toBeInTheDocument();
			expect(
				screen.getByText("Cada área comum usa 1 da reserva."),
			).toBeInTheDocument();
			await user.click(
				screen.getByRole("button", { name: "Ajuda: Áreas comuns" }),
			);
			expect(
				screen.getByText(
					"O hall de entrada e o Hall em cada andar estão no passo 1.",
				),
			).toBeInTheDocument();
			expect(screen.getByText("Torre única")).toBeInTheDocument();
			expect(
				screen.getByText("Preencha as faixas para ver os andares."),
			).toBeInTheDocument();
			expect(
				await screen.findByText(
					"Complete as faixas para ver quanto da reserva esta estrutura usa.",
				),
			).toBeInTheDocument();
		});

		test("counts the plan and says what it uses and what is left as the fields are typed (W4)", async () => {
			const { handler } = wizardApi({ units: balance(150) });
			open(handler);
			await describeTower("3", "01, 04");
			await checkHall();

			expect(
				await screen.findByText("1 torre · 4 andares · 12 unidades"),
			).toBeInTheDocument();
			expect(
				screen.getByText("4 áreas comuns · Tipologia A: 12"),
			).toBeInTheDocument();
			expect(
				await screen.findByText(
					"Esta estrutura usa 16 de 150 reservadas. Depois de criar, sobram 134.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText("12 unidades + 3 halls de andar + 1 hall de entrada"),
			).toBeInTheDocument();
			expect(
				within(rangeRegion(1)).getByText(
					"12 unidades · 3 andares · finais 01, 02, 03 e 04",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText("Total: 12 unidades em 3 andares"),
			).toBeInTheDocument();
			const facade = screen.getByRole("list", { name: "Fachada da Torre A" });
			expect(within(facade).getByText("Térreo")).toBeInTheDocument();
			expect(within(facade).getByText("Hall de entrada")).toBeInTheDocument();
			expect(within(facade).getByText("304")).toBeInTheDocument();
			expect(within(facade).getAllByText("Hall")).toHaveLength(3);
		});

		test("asks for the numbering right after the tower count, before the first tower (#351)", async () => {
			const { handler } = wizardApi();
			open(handler);

			const numbering = await screen.findByRole("radiogroup", {
				name: "Numeração das unidades",
			});

			expect(
				screen
					.getByRole("button", { name: "Uma torre a mais" })
					.compareDocumentPosition(numbering),
			).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
			expect(
				numbering.compareDocumentPosition(
					screen.getByText("Faixas de andares"),
				),
			).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		});

		test("renumbers the units when the numbering changes", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			const facade = await screen.findByRole("list", {
				name: "Fachada da Torre A",
			});
			expect(within(facade).getByText("202")).toBeInTheDocument();

			await user.click(screen.getByRole("radio", { name: "1A, 1B" }));

			expect(within(facade).getByText("2B")).toBeInTheDocument();
			expect(within(facade).queryByText("202")).not.toBeInTheDocument();
			const finals = screen.getByRole("textbox", { name: "Finais" });
			expect(finals).toHaveValue("A, B");
			expect(finals).toHaveAttribute("placeholder", "Ex.: A, B");
			expect(screen.getByText(/finais A e B$/)).toBeInTheDocument();

			await user.click(screen.getByRole("radio", { name: "101, 102" }));

			expect(finals).toHaveValue("01, 02");
			expect(within(facade).getByText("202")).toBeInTheDocument();
		});

		test("leaves the ground floor and the halls out when unchecked", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");

			await checkHall();
			expect(await screen.findByText(/^3 áreas comuns/)).toBeInTheDocument();

			await user.click(
				screen.getByRole("checkbox", { name: /Térreo sem unidades/ }),
			);
			await checkHall();

			expect(
				await screen.findByText("1 torre · 2 andares · 4 unidades"),
			).toBeInTheDocument();
			expect(screen.getByText(/^0 áreas comuns/)).toBeInTheDocument();
		});

		test("asks for each name and copies the previous tower with the next letter, without the hall (W1 with two towers)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("12", "01, 04");
			await checkHall();

			await user.click(
				await screen.findByRole("button", { name: "Uma torre a mais" }),
			);

			const names = screen.getAllByRole("textbox", { name: "Nome" });
			expect(names.map((field) => (field as HTMLInputElement).value)).toEqual([
				"Torre A",
				"Torre B",
			]);
			expect(
				nth(screen.getAllByRole("textbox", { name: "Último andar" }), 1),
			).toHaveValue("12");
			expect(
				nth(screen.getAllByRole("textbox", { name: "Finais" }), 1),
			).toHaveValue("01, 04");
			expect(hallCheckbox(0)).toBeChecked();
			expect(hallCheckbox(1)).not.toBeChecked();
			expect(
				nth(
					screen.getAllByRole("checkbox", { name: "Térreo sem unidades" }),
					1,
				),
			).toBeChecked();
			expect(
				await screen.findByText("2 torres · 26 andares · 96 unidades"),
			).toBeInTheDocument();
			expect(
				screen.getByText("Torre A: 48 unidades em 12 andares"),
			).toBeInTheDocument();
			expect(
				screen.getByText("Torre B: 48 unidades em 12 andares"),
			).toBeInTheDocument();
			expect(screen.queryByText("Torre única")).not.toBeInTheDocument();
			expect(screen.queryByText(/Com uma torre só/)).not.toBeInTheDocument();
		});

		test("adds towers past a dozen", async () => {
			const { handler } = wizardApi();
			open(handler);
			const more = await screen.findByRole("button", {
				name: "Uma torre a mais",
			});

			for (let count = 1; count < 13; count++) await user.click(more);

			expect(screen.getAllByRole("textbox", { name: "Nome" })).toHaveLength(13);
			expect(more).toBeEnabled();
		});

		test("shows Criando estrutura… and blocks a second send (W6)", async () => {
			const { handler, sent } = wizardApi({
				create: () => new Promise(() => {}),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await user.click(await createButton());

			const sending = await screen.findByRole("button", {
				name: "Criando estrutura…",
			});
			expect(sending).toBeDisabled();
			await user.click(sending);
			expect(sent).toHaveLength(1);
		});

		test("keeps the draft as sent while the request runs and still opens the project when it succeeds (W6)", async () => {
			let succeed: () => void = () => {};
			const { handler, sent } = wizardApi({
				create: (body) =>
					new Promise((resolve) => {
						succeed = () => resolve(json({ counts: countsOf(body) }, 201));
					}),
			});
			const { router } = open(handler);
			await describeTower("3", "01, 04");
			await user.click(await createButton());
			await screen.findByRole("button", { name: "Criando estrutura…" });

			await user.type(
				screen.getByRole("textbox", { name: "Último andar" }),
				"9",
			);
			await checkHall();

			expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"3",
			);
			expect(hallCheckbox()).not.toBeChecked();
			succeed();
			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(
				await screen.findByText("Estrutura criada: 1 torre e 12 unidades."),
			).toBeInTheDocument();
			expect(sent).toHaveLength(1);
		});

		test("locks all common-area controls while the request runs (W11)", async () => {
			let fail: () => void = () => {};
			const { handler } = wizardApi({
				create: () =>
					new Promise((resolve) => {
						fail = () => resolve(json({}, 500));
					}),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await user.click(await createButton());
			await screen.findByRole("button", { name: "Criando estrutura…" });

			const projectArea = screen.getByRole("textbox", {
				name: "Área comum da obra",
			});
			expect(projectArea).toBeDisabled();
			expect(
				screen.getByRole("button", { name: "Área comum num andar" }),
			).toBeDisabled();
			fail();
			await screen.findByText("Não foi possível confirmar");
			expect(projectArea).toBeDisabled();
		});

		test("creates the plan in one request with parents before children, then opens the project with the toast (W10)", async () => {
			const { handler, sent } = wizardApi();
			const { router } = open(handler);
			await describeTower("3", "01, 04");
			await user.type(
				screen.getByRole("textbox", { name: "Área comum da obra" }),
				"Guarita{Enter}",
			);
			await user.click(await createButton());

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(sent).toHaveLength(1);
			const { locations } = sent[0] as CreateStructure;
			expect(locations).toHaveLength(1 + 4 + 12 + 1 + 1);
			const seen = new Set<string>();
			for (const location of locations) {
				expect(z.uuid().safeParse(location.id).success).toBe(true);
				if (location.parentId !== null)
					expect(seen.has(location.parentId)).toBe(true);
				seen.add(location.id);
			}
			expect(
				locations.filter((l) => l.type === "tower").map((l) => l.name),
			).toEqual(["Torre A"]);
			expect(
				locations.filter((l) => l.type === "floor").map((l) => l.name),
			).toEqual(["Térreo", "1º andar", "2º andar", "3º andar"]);
			expect(
				locations
					.filter((l) => l.type === "unit")
					.slice(0, 5)
					.map((l) => l.name),
			).toEqual(["101", "102", "103", "104", "201"]);
			expect(
				await screen.findByText("Estrutura criada: 1 torre e 12 unidades."),
			).toBeInTheDocument();
		});

		test("keeps the draft after a failure and resends the same ids (W7)", async () => {
			const { handler, sent } = wizardApi({
				create: (body, attempt) =>
					attempt === 1 ? json({}, 500) : json({ counts: countsOf(body) }, 201),
			});
			const { router } = open(handler);
			await describeTower("3", "01, 04");
			await user.click(await createButton());

			expect(
				await screen.findByText("Não foi possível confirmar"),
			).toBeInTheDocument();
			expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"3",
			);
			expect(await createButton()).toBeDisabled();

			await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(sent).toHaveLength(2);
			expect(sent[1]).toEqual(sent[0]);
		});

		test("uses new ids once the draft has changed since a failure and drops the alert (W7)", async () => {
			const { handler, sent } = wizardApi({
				create: (_body, attempt) =>
					attempt === 1 ? json({}, 500) : new Promise(() => {}),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");
			await user.click(screen.getByRole("button", { name: "Voltar a editar" }));
			await waitFor(() =>
				expect(
					screen.getByRole("textbox", { name: "Último andar" }),
				).toBeEnabled(),
			);

			await typeInto("Último andar", "4");

			expect(
				screen.queryByText("Não foi possível confirmar"),
			).not.toBeInTheDocument();
			await user.click(await createButton());
			await waitFor(() => expect(sent).toHaveLength(2));
			const ids = (body: CreateStructure | undefined) =>
				new Set(body?.locations.map((location) => location.id));
			const first = ids(sent[0]);
			expect([...ids(sent[1])].some((id) => first.has(id))).toBe(false);
		});

		test("shows the names that clash and keeps the draft (LOCATION_NAME_TAKEN)", async () => {
			const { handler } = wizardApi({
				create: () =>
					problem(409, LOCATION_NAME_TAKEN, { names: ["Torre A", "Guarita"] }),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await user.click(await createButton());

			expect(
				await screen.findByText(
					"Já existe um local com os nomes “Torre A” e “Guarita”. Troque esses nomes e tente de novo.",
				),
			).toBeInTheDocument();
			expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"3",
			);
			expect(screen.queryByText(/Nada foi salvo/)).not.toBeInTheDocument();
		});
	});
});
