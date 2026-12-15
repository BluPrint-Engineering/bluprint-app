import { NO_UNITS_LEFT } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json } from "@/test/renderApp";
import {
	addButton,
	OBRA,
	open,
	pathFor,
	scenario,
	typeInto,
	user,
} from "@/test/structureWizard";

describe("adding floors to a tower (W9)", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("on the desktop", () => {
		test("counts what the new floors use and what is left, marking the new floors in the preview (W9)", async () => {
			const { handler, towerB } = scenario({ remaining: 12 });
			open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");

			expect(
				await screen.findByText("Torre B ganha 2 andares e 8 unidades"),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"Estes andares usam 10 das 12 que restam na reserva. Depois de adicionar, sobram 2.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText("8 unidades + 2 halls de andar"),
			).toBeInTheDocument();
			expect(
				screen.getByText("8 unidades · 2 andares · finais 01, 02, 03 e 04"),
			).toBeInTheDocument();
			expect(
				screen.getByText("2 áreas comuns · Tipologia A: 4 · Tipologia B: 4"),
			).toBeInTheDocument();
			const facade = screen.getByRole("list", { name: "Fachada da Torre B" });
			const floors = within(facade).getAllByRole("listitem");
			expect(floors.map((item) => item.firstChild?.textContent)).toEqual([
				"12º",
				"11º",
			]);
			expect(within(facade).getByText("1104").className).toMatch(
				/border-dashed/,
			);
			expect(
				await screen.findByRole("button", { name: "Adicionar 2 andares" }),
			).toBeEnabled();
			expect(
				screen.getByText(
					"Nada é salvo antes de adicionar. Depois, tudo se ajusta na fachada e na configuração. O rascunho fica guardado até lá, mesmo se a página for atualizada.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"Escolhidas no Hall em cada andar, no hall de entrada e em cada área comum.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"Nenhum ajuste. Cada local começa com suas disciplinas padrão.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"A lista de cômodos de cada tipo, num catálogo para unidades e outro para áreas comuns. Uma tipologia de área comum só vale para área comum.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"Cada regra dá uma tipologia às unidades dos finais e andares escolhidos. Final que a torre não tem fica de fora, sem erro.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"Unidade sem regra fica sem tipologia, e os cômodos dela se cadastram nela.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"Unidades e áreas comuns novas começam com as disciplinas que valem em todas as unidades e áreas comuns. Andares e torres começam só com Hidráulica e Elétrica. Geral não entra na lista.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"Depois de criar, ligue ou desligue disciplinas em cada local ou em lote. A escolha de onde uma disciplina vale fica definida na criação. Cor e planta própria se ajustam na configuração.",
				),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Ajuda: Prévia" }),
			).not.toBeInTheDocument();
		});

		test("refuses floors above what remains and disables the button (W9b)", async () => {
			const { handler, towerB, created } = scenario({
				summary: { ...OBRA, role: "manager" },
				remaining: 6,
			});
			open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");

			expect(
				await screen.findByText("Faltam 4 unidades na reserva"),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					/Estes andares usam 10 e a obra ainda tem 6\. Peça mais ao admin da construtora\./,
				),
			).toBeInTheDocument();
			expect(
				screen.getByText("Estes andares usam 10 de 100 reservadas."),
			).toBeInTheDocument();
			expect(
				screen.queryByText(/Depois de adicionar, sobram/),
			).not.toBeInTheDocument();
			const button = await addButton();
			expect(button).toBeDisabled();
			await user.click(button);
			expect(created).toHaveLength(0);
		});

		test("takes the server's numbers when someone spent the units first (W7b)", async () => {
			const refused: ReturnType<typeof scenario> = scenario({
				summary: { ...OBRA, role: "manager" },
				create: () => {
					refused.state.units.remaining = 6;
					return json(
						{
							type: "about:blank",
							title: "Conflict",
							status: 409,
							code: NO_UNITS_LEFT,
							requested: 10,
							available: 6,
						},
						409,
					);
				},
			});
			open(refused.handler, pathFor(refused.towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 2 andares" }),
			);

			expect(
				await screen.findByText("Faltam 4 unidades na reserva"),
			).toBeInTheDocument();
			expect(
				screen.getByText(/Estes andares usam 10 e a obra ainda tem 6\./),
			).toBeInTheDocument();
			expect(await addButton()).toBeDisabled();
		});

		test.each([
			[
				319,
				"Estes andares usam 4 das 319 que restam na reserva. Depois de adicionar, sobram 315.",
				undefined,
			],
			[
				2,
				"Estes andares usam 4 de 400 reservadas.",
				"Estes andares usam 4 e a obra ainda tem 2.",
			],
			[
				0,
				"Estes andares usam 4 de 400 reservadas.",
				"Estes andares usam 4 e a reserva da obra acabou.",
			],
		])(
			"counts units and floor halls against %i left in the reservation",
			async (remaining, line, missing) => {
				const { handler, towerB } = scenario({
					summary: { ...OBRA, role: "manager" },
					reserved: 400,
					remaining,
				});
				open(handler, pathFor(towerB.id));
				await typeInto("Último andar", "12");
				await typeInto("Finais", "01");

				expect(await screen.findByText(line)).toBeInTheDocument();
				expect(
					screen.getByText("2 unidades + 2 halls de andar"),
				).toBeInTheDocument();
				if (missing === undefined) {
					expect(screen.queryByRole("alert")).not.toBeInTheDocument();
					expect(await addButton()).toBeEnabled();
				} else {
					const alert = await screen.findByRole("alert");
					expect(alert).toHaveTextContent(
						`Faltam ${4 - remaining} unidades na reserva`,
					);
					expect(alert).toHaveTextContent(
						`${missing} Peça mais ao admin da construtora.`,
					);
					expect(await addButton()).toBeDisabled();
				}
			},
		);

		test("says nothing of units for a number that holds common areas", async () => {
			const { handler, towerB } = scenario({ remaining: 3 });
			open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01");

			const alert = await screen.findByRole("alert");
			expect(alert).toHaveTextContent("Falta 1 unidade na reserva");
			expect(document.body).not.toHaveTextContent(/\d+\s+unidades?\s+e a obra/);
			expect(document.body).not.toHaveTextContent(/Tire \d/);
		});
	});
});
