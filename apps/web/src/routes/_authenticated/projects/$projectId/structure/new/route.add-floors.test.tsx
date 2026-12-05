import { type CreateStructure, LOCATION_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { json } from "@/test/renderApp";
import { floor, tower } from "@/test/structureApi/builders";
import {
	dropRule,
	OBRA,
	open,
	pathFor,
	scenario,
	typeA,
	typeB,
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
		test("opens the band, the tower's fields and nothing for a new tower (W9)", async () => {
			const { handler, towerB } = scenario();
			open(handler, pathFor(towerB.id));

			expect(
				await screen.findByRole("heading", {
					level: 1,
					name: "Adicionar andares à Torre B",
				}),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"A Torre B tem hoje do 1º ao 10º andar. Use andares que ela ainda não tem.",
				),
			).toBeInTheDocument();
			expect(screen.getByRole("link", { name: "Torre B" })).toHaveAttribute(
				"href",
				`/projects/${OBRA.id}/locations/${towerB.id}`,
			);
			for (const name of ["Novos andares", "Tipologias", "Prévia"]) {
				expect(
					screen.getByRole("heading", { level: 2, name }),
				).toBeInTheDocument();
			}
			expect(
				screen.queryByRole("heading", { level: 2, name: "Áreas comuns" }),
			).not.toBeInTheDocument();
			expect(
				screen.getByText(
					"Os andares novos entram na Torre B pela ordem do número, com as suas faixas e finais.",
				),
			).toBeInTheDocument();
			expect(screen.getByRole("textbox", { name: "Do andar" })).toHaveValue(
				"11",
			);
			expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"",
			);
			expect(screen.getByRole("textbox", { name: "Finais" })).toHaveValue("");
			expect(
				screen.getByText("Preencha a faixa para ver as unidades."),
			).toBeInTheDocument();
			expect(screen.getByRole("button", { name: "Faixa" })).toBeInTheDocument();
			expect(
				screen.getByRole("checkbox", { name: "Andares sem unidades" }),
			).not.toBeChecked();
			expect(
				screen.getByRole("checkbox", { name: "Hall em cada andar" }),
			).toBeChecked();
			expect(
				screen.getByText(
					"Repete a escolha da Torre B. Desmarque para não criar os halls só nesta adição.",
				),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("checkbox", { name: /Térreo sem unidades/ }),
			).not.toBeInTheDocument();
			expect(screen.queryByText("Quantas torres?")).not.toBeInTheDocument();
			expect(
				screen.queryByText("Numeração das unidades"),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("textbox", { name: "Área comum da obra" }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("textbox", { name: "Área comum de cada torre" }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Área comum num andar" }),
			).not.toBeInTheDocument();
		});

		test("shows the tipologias the project already has as they are, and mirrors the finals of the last floor", async () => {
			const { handler, towerB } = scenario();
			open(handler, pathFor(towerB.id));
			await screen.findByRole("heading", { level: 1 });

			const cards = screen.getAllByText(/^Tipologia [AB]$/, {
				selector: "span.font-semibold",
			});
			expect(cards.map((card) => card.textContent)).toEqual([
				"Tipologia A",
				"Tipologia B",
			]);
			expect(
				screen.queryByRole("textbox", { name: "Nome da tipologia" }),
			).not.toBeInTheDocument();
			expect(screen.getByText("Quarto")).toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Tirar Quarto" }),
			).not.toBeInTheDocument();
			expect(
				screen.getAllByText(
					"Já existe na obra. Os cômodos mudam na Configuração.",
				),
			).toHaveLength(2);
			expect(
				screen.getByRole("button", { name: "Copiar Tipologia A" }),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Tirar Tipologia A" }),
			).not.toBeInTheDocument();
			const first = within(screen.getByRole("group", { name: "Regra 1" }));
			expect(
				first.getByRole("button", { name: "Finais da regra 1" }),
			).toHaveTextContent("01 e 03");
			expect(
				first.getByRole("combobox", { name: "Tipologia da regra 1" }),
			).toHaveValue(typeA.id);
			const second = within(screen.getByRole("group", { name: "Regra 2" }));
			expect(
				second.getByRole("button", { name: "Finais da regra 2" }),
			).toHaveTextContent("02 e 04");
			expect(
				screen.queryByRole("combobox", { name: /^Torre/ }),
			).not.toBeInTheDocument();
		});

		test("keeps the mirrored finals of the rules while the finals are typed", async () => {
			const { handler, towerB } = scenario({ remaining: 12 });
			open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");
			await user.tab();

			expect(
				screen.getByRole("button", { name: "Finais da regra 1" }),
			).toHaveTextContent("01 e 03");
			expect(
				screen.getByRole("button", { name: "Finais da regra 2" }),
			).toHaveTextContent("02 e 04");
			expect(
				screen.queryByText("Escolha ao menos um final."),
			).not.toBeInTheDocument();
		});

		test("sends the new floors under the existing tower with the existing tipologias, then opens the tower with the toast (W10)", async () => {
			const { handler, towerB, created } = scenario({ remaining: 12 });
			const { router } = open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 2 andares" }),
			);

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(
					`/projects/${OBRA.id}/locations/${towerB.id}`,
				);
			});
			expect(created).toHaveLength(1);
			const body = nth(created, 0) as CreateStructure;
			expect(body.typologies).toEqual([]);
			expect(
				body.locations
					.filter(({ type }) => type === "floor")
					.map(({ name, parentId, position }) => [name, parentId, position]),
			).toEqual([
				["11º andar", towerB.id, 11],
				["12º andar", towerB.id, 12],
			]);
			expect(
				body.locations
					.filter(({ type }) => type === "unit")
					.map(({ name, typologyId }) => [name, typologyId]),
			).toEqual([
				["1101", typeA.id],
				["1102", typeB.id],
				["1103", typeA.id],
				["1104", typeB.id],
				["1201", typeA.id],
				["1202", typeB.id],
				["1203", typeA.id],
				["1204", typeB.id],
			]);
			expect(body.locations.some(({ type }) => type === "tower")).toBe(false);
			expect(
				await screen.findByText("2 andares adicionados à Torre B."),
			).toBeInTheDocument();
			expect(
				await screen.findByRole("list", { name: "Fachada da Torre B" }),
			).toBeInTheDocument();
			expect(
				screen.getByRole("link", { name: "12º andar" }),
			).toBeInTheDocument();
		});

		test("drops the halls of this addition without changing the tower's own choice", async () => {
			const { handler, towerB, created } = scenario({ remaining: 12 });
			open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01");
			await dropRule(2);
			expect(
				await screen.findByText(
					"Estes andares usam 4 das 12 que restam na reserva. Depois de adicionar, sobram 8.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText("2 unidades + 2 halls de andar"),
			).toBeInTheDocument();

			await user.click(
				screen.getByRole("checkbox", { name: "Hall em cada andar" }),
			);
			expect(
				await screen.findByText(
					"Estes andares usam 2 das 12 que restam na reserva. Depois de adicionar, sobram 10.",
				),
			).toBeInTheDocument();
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 2 andares" }),
			);

			await waitFor(() => expect(created).toHaveLength(1));
			const body = nth(created, 0) as CreateStructure;
			expect(body.locations.some(({ name }) => name === "Hall")).toBe(false);
			expect(
				towerB.floors
					.find((one) => one.name === "10º andar")
					?.commonAreas.some((area) => area.name === "Hall"),
			).toBe(true);
		});

		test("creates a floor with no units when the range says so", async () => {
			const { handler, towerB, created } = scenario({ remaining: 12 });
			open(handler, pathFor(towerB.id));
			await user.click(
				await screen.findByRole("checkbox", { name: "Andares sem unidades" }),
			);
			await typeInto("Último andar", "11");
			await user.tab();
			expect(screen.getByText("0 unidades · 1 andar")).toBeInTheDocument();
			expect(screen.getAllByText("Escolha ao menos um final.")).toHaveLength(2);
			await dropRule(1);
			await dropRule(1);
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 1 andar" }),
			);

			await waitFor(() => expect(created).toHaveLength(1));
			const body = nth(created, 0) as CreateStructure;
			expect(body.locations.filter(({ type }) => type === "unit")).toEqual([]);
			expect(
				body.locations
					.filter(({ type }) => type === "floor")
					.map(({ name }) => name),
			).toEqual(["11º andar"]);
		});

		test("describes the hall as Montar does when the tower's highest floor has none", async () => {
			const withoutHall = tower("Torre B", [
				floor("1º andar", [{ name: "101", typology: "Tipologia A" }]),
				floor("2º andar", [{ name: "201", typology: "Tipologia A" }]),
			]);
			const { handler } = scenario({ towerB: withoutHall });
			open(handler, pathFor(withoutHall.id));

			expect(
				await screen.findByRole("checkbox", { name: "Hall em cada andar" }),
			).not.toBeChecked();
			expect(
				screen.getByText(
					"Um Hall em cada andar da torre. Cada um usa 1 da reserva.",
				),
			).toBeInTheDocument();
			expect(screen.queryByText(/^Repete a escolha/)).not.toBeInTheDocument();
		});

		test("starts a tower without floors at the 1º", async () => {
			const empty = tower("Torre B");
			const { handler } = scenario({ towerB: empty });
			open(handler, pathFor(empty.id));

			expect(
				await screen.findByRole("textbox", { name: "Do andar" }),
			).toHaveValue("1");
			expect(
				screen.getByText("A Torre B ainda não tem andares."),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"Os andares novos entram na Torre B pela ordem do número, com as suas faixas e finais.",
				),
			).toBeInTheDocument();
			expect(screen.getByRole("textbox", { name: "Finais" })).toHaveValue("");
			expect(
				screen.getByRole("checkbox", { name: "Hall em cada andar" }),
			).toBeChecked();
			expect(
				screen.getByText(
					"Um Hall em cada andar da torre. Cada um usa 1 da reserva.",
				),
			).toBeInTheDocument();
			expect(screen.queryByText(/^Repete a escolha/)).not.toBeInTheDocument();
		});

		test("describes the hall as Montar does when the tower has no numbered floor", async () => {
			const unnumbered = tower("Torre B", [
				floor("Térreo", [], ["Hall de entrada"]),
				floor("Cobertura", [], ["Hall"]),
			]);
			const { handler } = scenario({ towerB: unnumbered });
			open(handler, pathFor(unnumbered.id));

			expect(
				await screen.findByRole("checkbox", { name: "Hall em cada andar" }),
			).toBeChecked();
			expect(
				screen.getByText(
					"Um Hall em cada andar da torre. Cada um usa 1 da reserva.",
				),
			).toBeInTheDocument();
			expect(screen.queryByText(/^Repete a escolha/)).not.toBeInTheDocument();
		});

		test("shows the server's refusal when a name is taken and keeps the draft", async () => {
			const { handler, towerB } = scenario({
				create: () =>
					json(
						{
							type: "about:blank",
							title: "Conflict",
							status: 409,
							code: LOCATION_NAME_TAKEN,
							names: ["11º andar"],
						},
						409,
					),
			});
			open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01");
			await dropRule(2);
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 2 andares" }),
			);

			expect(
				await screen.findByText(/Já existe um local com o nome “11º andar”/),
			).toBeInTheDocument();
			expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"12",
			);
		});
	});

	describe("on a project with a single tower", () => {
		test("drops the tower from the band, the lines and the toast, and goes back to the project", async () => {
			const { handler, towerB, created } = scenario({
				several: false,
				remaining: 12,
			});
			const { router } = open(handler, pathFor(towerB.id));

			expect(
				await screen.findByRole("heading", {
					level: 1,
					name: "Adicionar andares",
				}),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"A obra tem hoje do 1º ao 10º andar. Use andares que ela ainda não tem.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByRole("link", { name: "Casa Moinhos" }),
			).toHaveAttribute("href", `/projects/${OBRA.id}`);
			await typeInto("Último andar", "11");
			await typeInto("Finais", "01, 04");
			expect(
				await screen.findByText("A obra ganha 1 andar e 4 unidades"),
			).toBeInTheDocument();
			await user.click(
				await screen.findByRole("button", { name: "Adicionar 1 andar" }),
			);

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(created).toHaveLength(1);
			expect(
				await screen.findByText("1 andar adicionado."),
			).toBeInTheDocument();
		});
	});
});
