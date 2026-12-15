import { type CreateStructure, TYPOLOGY_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json, problem } from "@/test/renderApp";
import {
	addRule,
	addTypology,
	chooseFinals,
	chooseFloors,
	countsOf,
	createButton,
	describeTower,
	finalsButton,
	OBRA,
	open,
	ruleGroup,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("structure wizard", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("the typologies", () => {
		test("starts with one rule that gives the typology to every unit of the tower, and says how to use it (W3)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01, 02");

			expect(
				await screen.findByRole("heading", { level: 2, name: "Tipologias" }),
			).toBeInTheDocument();
			expect(
				screen.getByRole("textbox", { name: "Nome da tipologia" }),
			).toHaveValue("Tipologia A");
			expect(screen.getByText("0 cômodos")).toBeInTheDocument();
			expect(
				screen.getByRole("button", { name: "Nova tipologia" }),
			).toBeInTheDocument();
			const rule = within(ruleGroup(1));
			expect(rule.getByText("Regra 1 · Tipologia A")).toBeInTheDocument();
			expect(rule.getByText("6 unidades")).toBeInTheDocument();
			expect(finalsButton(1)).toHaveTextContent("Todos os finais");
			expect(
				rule.getByRole("combobox", { name: "Do andar da regra 1" }),
			).toHaveDisplayValue("Primeiro");
			expect(
				rule.getByRole("combobox", { name: "Até o andar da regra 1" }),
			).toHaveDisplayValue("Último");
			expect(
				rule.getByRole("combobox", { name: "Tipologia da regra 1" }),
			).toHaveDisplayValue("Tipologia A");
			expect(
				rule.queryByRole("combobox", { name: /Torre/ }),
			).not.toBeInTheDocument();
			expect(
				screen.getByText("Cada regra dá uma tipologia a finais e andares."),
			).toBeInTheDocument();
			expect(
				screen.queryByText(
					"Final que a torre não tem fica de fora, sem erro. Unidade sem regra fica sem tipologia, e os cômodos dela se cadastram nela.",
				),
			).not.toBeInTheDocument();
			await user.click(
				screen.getByRole("button", { name: "Ajuda: Onde se aplica" }),
			);
			expect(
				screen.getByText(
					"Final que a torre não tem fica de fora, sem erro. Unidade sem regra fica sem tipologia, e os cômodos dela se cadastram nela.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText("Só valem para áreas comuns."),
			).toBeInTheDocument();
			expect(
				screen.queryByText(
					"Escolhidas no Hall em cada andar, no hall de entrada e em cada área comum.",
				),
			).not.toBeInTheDocument();
			expect(
				screen.queryByText(/A lista de cômodos de cada tipo/),
			).not.toBeInTheDocument();
			expect(
				screen.queryByText(
					"Unidade sem regra fica sem tipologia, e os cômodos dela se cadastram nela.",
				),
			).not.toBeInTheDocument();
			expect(
				screen.queryByText(
					/Cada regra dá uma tipologia às unidades dos finais/,
				),
			).not.toBeInTheDocument();
			await user.click(
				screen.getByRole("button", { name: "Ajuda: Tipologias: Áreas comuns" }),
			);
			expect(
				screen.getByText(
					"Escolhidas no Hall em cada andar, no hall de entrada e em cada área comum.",
				),
			).toBeInTheDocument();
		});

		test("lists the rooms of a typology, refuses a repeated one and takes one out (W3)", async () => {
			const { handler } = wizardApi();
			open(handler);
			const rooms = await screen.findByRole("combobox", {
				name: "Novo cômodo",
			});

			await user.type(rooms, "Sala{Enter}");
			await user.type(rooms, "Cozinha{Enter}");

			expect(screen.getByText("2 cômodos")).toBeInTheDocument();
			expect(rooms).toHaveValue("");
			await user.type(rooms, " sala {Enter}");
			expect(
				screen.getByText("Esse cômodo já está na tipologia."),
			).toBeInTheDocument();
			expect(screen.getByText("2 cômodos")).toBeInTheDocument();

			await user.click(screen.getByRole("button", { name: "Tirar Sala" }));

			expect(screen.getByText("1 cômodo")).toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Tirar Sala" }),
			).not.toBeInTheDocument();
		});

		test("adds a second typology and applies each by final, counting them in the preview (W3, W4)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 04");

			await addTypology();
			await addRule();
			await chooseFinals(1, "01", "03");
			await chooseFinals(2, "02", "04");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Tipologia da regra 2" }),
				"Tipologia B",
			);

			expect(finalsButton(1)).toHaveTextContent("01 e 03");
			expect(finalsButton(2)).toHaveTextContent("02 e 04");
			expect(
				within(ruleGroup(2)).getByText("Regra 2 · Tipologia B"),
			).toBeInTheDocument();
			expect(
				await screen.findByText(
					"1 área comum · Tipologia A: 4 · Tipologia B: 4",
				),
			).toBeInTheDocument();
			expect(
				screen.queryByText(/Os cômodos delas se cadastram/),
			).not.toBeInTheDocument();
			const facade = screen.getByRole("list", { name: "Fachada da Torre A" });
			expect(within(facade).getByText("101")).toHaveAttribute(
				"title",
				"Tipologia A",
			);
			expect(within(facade).getByText("102")).toHaveAttribute(
				"title",
				"Tipologia B",
			);
		});

		test("limits a rule to a range of floors and warns of the units it leaves without a typology (W4)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("4", "01, 02");

			await chooseFloors(1, "2º", "3º");

			expect(
				await screen.findByText(
					"4 unidades ficam sem tipologia. Os cômodos delas se cadastram em cada uma.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText("1 área comum · Tipologia A: 4 · Sem tipologia: 4"),
			).toBeInTheDocument();
			const facade = screen.getByRole("list", { name: "Fachada da Torre A" });
			expect(within(facade).getByText("101")).toHaveAttribute(
				"title",
				"Sem tipologia",
			);
			expect(within(facade).getByText("201")).toHaveAttribute(
				"title",
				"Tipologia A",
			);
		});

		test("warns in the singular for one unit and clears the warning when a rule covers it (W4)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("1", "01, 02");

			await chooseFinals(1, "01");

			expect(
				await screen.findByText(
					"1 unidade fica sem tipologia. Os cômodos delas se cadastram em cada uma.",
				),
			).toBeInTheDocument();

			await addRule();
			await chooseFinals(2, "02");

			await waitFor(() => {
				expect(
					screen.queryByText(/Os cômodos delas se cadastram/),
				).not.toBeInTheDocument();
			});
		});

		test("takes a typology out together with the rules that point at it", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("1", "01, 02");

			await user.click(
				await screen.findByRole("button", { name: "Tirar Tipologia A" }),
			);

			expect(
				screen.queryByRole("group", { name: "Regra 1" }),
			).not.toBeInTheDocument();
			expect(
				await screen.findByText(
					"2 unidades ficam sem tipologia. Os cômodos delas se cadastram em cada uma.",
				),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("textbox", { name: "Nome da tipologia" }),
			).not.toBeInTheDocument();
		});

		test("leaves a new tower without a rule and without a typology, and offers the tower in each rule (W3)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");

			await user.click(
				await screen.findByRole("button", { name: "Uma torre a mais" }),
			);

			expect(
				within(ruleGroup(1)).getByRole("button", {
					name: "Torres da regra 1",
				}),
			).toHaveTextContent("Torre A");
			expect(screen.queryByRole("group", { name: "Regra 2" })).toBeNull();
			expect(within(ruleGroup(1)).getByText("4 unidades")).toBeInTheDocument();
			expect(
				await screen.findByText(
					/^2 áreas comuns · Tipologia A: 4 · Sem tipologia: 4$/,
				),
			).toBeInTheDocument();
		});

		test("sends the typologies with their rooms and the typology of each unit (W10)", async () => {
			const { handler, sent } = wizardApi();
			const { router } = open(handler);
			await describeTower("1", "01, 02");
			const rooms = await screen.findByRole("combobox", {
				name: "Novo cômodo",
			});
			await user.type(rooms, "Sala{Enter}");
			await user.type(rooms, "Cozinha{Enter}");
			await user.click(await createButton());

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			const { typologies, locations } = sent[0] as CreateStructure;
			expect(typologies).toEqual([
				{
					id: expect.stringMatching(UUID),
					name: "Tipologia A",
					locationType: "unit",
					rooms: [
						{ id: expect.stringMatching(UUID), name: "Sala" },
						{ id: expect.stringMatching(UUID), name: "Cozinha" },
					],
				},
			]);
			const units = locations.filter((l) => l.type === "unit");
			expect(units).toHaveLength(2);
			expect(units.map((l) => l.typologyId)).toEqual([
				typologies[0]?.id,
				typologies[0]?.id,
			]);
			expect(
				locations
					.filter((l) => l.type !== "unit")
					.every((l) => l.typologyId === undefined),
			).toBe(true);
		});

		test("resends the same typology and room ids after a failure (W7)", async () => {
			const { handler, sent } = wizardApi({
				create: (body, attempt) =>
					attempt === 1 ? json({}, 500) : json({ counts: countsOf(body) }, 201),
			});
			open(handler);
			await describeTower("1", "01, 02");
			await user.type(
				await screen.findByRole("combobox", {
					name: "Novo cômodo",
				}),
				"Sala{Enter}",
			);
			await user.click(await createButton());
			await screen.findByText("Não foi possível confirmar");

			await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

			await waitFor(() => expect(sent).toHaveLength(2));
			expect(sent[1]).toEqual(sent[0]);
		});

		test("asks for the typology's name and for a final, and focuses the first (W5)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2", "01, 04");
			await typeInto("Nome da tipologia", "");
			await chooseFinals(1, "Todos os finais");

			expect(finalsButton(1)).toHaveTextContent("Nenhum final");
			expect(
				within(ruleGroup(1)).getByText("Escolha ao menos um final."),
			).toBeInTheDocument();

			await user.click(await createButton());

			expect(
				await screen.findByText("Informe o nome da tipologia."),
			).toBeInTheDocument();
			await waitFor(() => {
				expect(
					screen.getByRole("textbox", { name: "Nome da tipologia" }),
				).toHaveFocus();
			});
			expect(sent).toHaveLength(0);
		});

		test("refuses a repeated typology name (W5)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2", "01, 04");
			await addTypology();
			await typeInto("Nome da tipologia", " tipologia  a ", 1);

			await user.click(await createButton());

			expect(
				await screen.findByText("Esse nome já existe nesta obra."),
			).toBeInTheDocument();
			expect(sent).toHaveLength(0);
		});

		test("shows the typology names that clash and keeps the draft (TYPOLOGY_NAME_TAKEN)", async () => {
			const { handler } = wizardApi({
				create: () =>
					problem(409, TYPOLOGY_NAME_TAKEN, { names: ["Tipologia A"] }),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await user.click(await createButton());

			expect(
				await screen.findByText("Esse nome já existe nesta obra."),
			).toBeInTheDocument();
			expect(
				screen.getByRole("textbox", { name: "Nome da tipologia" }),
			).toHaveValue("Tipologia A");
			expect(screen.queryByText(/Nada foi salvo/)).not.toBeInTheDocument();
		});
	});
});
