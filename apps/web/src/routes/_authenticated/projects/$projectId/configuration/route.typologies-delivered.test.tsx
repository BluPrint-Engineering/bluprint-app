import { PROJECT_DELIVERED, type ProjectSummary } from "@bluprint/shared";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { project } from "@/test/projectsApi";
import { problem } from "@/test/renderApp";
import {
	card,
	chooseFromMenu,
	group,
	openConfiguration,
	row,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

const LOCKED =
	"A obra foi entregue: as tipologias não podem mais ser alteradas.";

describe("Tipologias of a delivered project (C9)", () => {
	const delivered: ProjectSummary = {
		...project(7, "manager", "delivered"),
		name: "Casa Moinhos",
	};

	test("reads, opens and searches them, with nothing to change and the lock line", async () => {
		const { handler } = typologiesApi({ summary: delivered });
		await openConfiguration(handler);

		expect(group("Unidades").getByText("4 tipologias")).toBeInTheDocument();
		expect(
			group("Unidades").getByText("7 cômodos · 44 unidades"),
		).toBeInTheDocument();
		expect(card().getAllByText("Sem uso")).toHaveLength(2);
		expect(card().getByText(LOCKED)).toBeInTheDocument();
		expect(card().queryByRole("button", { name: /^Ações da / })).toBeNull();
		expect(
			card().queryByRole("button", { name: /^Nova tipologia/ }),
		).toBeNull();

		await userEvent.click(row("Tipologia B"));
		expect(card().getByText("Banheiro")).toBeInTheDocument();
		await userEvent.type(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
			"hall",
		);
		expect(card().queryByText("Tipologia A")).not.toBeInTheDocument();
		expect(card().getByText("Hall social")).toBeInTheDocument();
	});

	test("turns read-only when a save finds the project delivered", async () => {
		let closed = false;
		const open = typologiesApi({
			answer: () => {
				closed = true;
				return problem(409, PROJECT_DELIVERED);
			},
		});
		const closedApi = typologiesApi({ summary: delivered });
		await openConfiguration((url, init) =>
			(closed ? closedApi.handler : open.handler)(url, init),
		);
		await chooseFromMenu("Tipologia A", "Editar cômodos");
		await userEvent.click(screen.getByRole("button", { name: "Tirar Sala" }));

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(await card().findByText(LOCKED)).toBeInTheDocument();
		expect(
			screen.queryByRole("combobox", { name: /^Novo cômodo da / }),
		).toBeNull();
		expect(card().queryByRole("button", { name: /^Ações da / })).toBeNull();
		expect(
			card().queryByRole("button", { name: /^Nova tipologia/ }),
		).toBeNull();
	});
});
