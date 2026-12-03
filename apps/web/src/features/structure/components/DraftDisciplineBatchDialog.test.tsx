import type { CreateDiscipline } from "@bluprint/shared";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import type {
	DisciplineAdjustment,
	DisciplineLocation,
} from "../StructureWizard/disciplineAdjustments";
import {
	type AppliedAdjustment,
	type DraftBatchDiscipline,
	type DraftBatchTower,
	DraftDisciplineBatchDialog,
} from "./DraftDisciplineBatchDialog";
import type { NewDisciplineRefusal } from "./NewDisciplineDialog";

const user = userEvent.setup({ delay: null });

const TOWER_A: DraftBatchTower = {
	key: "a",
	name: "Torre A",
	floors: [
		{ id: "a-1", name: "1º andar" },
		{ id: "a-2", name: "2º andar" },
	],
};
const TOWER_B: DraftBatchTower = {
	key: "b",
	name: "Torre B",
	floors: [{ id: "b-0", name: "Térreo" }],
};

const place = (
	address: string,
	type: DisciplineLocation["type"],
	tower: string | null,
	floor: string | null,
): DisciplineLocation => ({ address, type, tower, floor });

const LOCATIONS: DisciplineLocation[] = [
	place("garage", "common_area", null, null),
	place("party-room", "common_area", "a", null),
	place("101", "unit", "a", "a-1"),
	place("102", "unit", "a", "a-1"),
	place("201", "unit", "a", "a-2"),
	place("hall-2", "common_area", "a", "a-2"),
	place("b-001", "unit", "b", "b-0"),
];

const discipline = (
	id: string,
	name: string,
	type: DraftBatchDiscipline["type"],
	appliesEverywhere: boolean,
): DraftBatchDiscipline => ({ id, name, type, appliesEverywhere });

const DISCIPLINES: DraftBatchDiscipline[] = [
	discipline("general", "Geral", "general", true),
	discipline("plumbing", "Hidráulica", "base", true),
	discipline("electrical", "Elétrica", "base", true),
	discipline("painting", "Pintura", "extra", true),
	discipline("pool", "Piscina", "extra", false),
	discipline("plaster", "Gesso", "extra", false),
];

type Create = (
	discipline: CreateDiscipline,
) =>
	| NewDisciplineRefusal
	| undefined
	| Promise<NewDisciplineRefusal | undefined>;

interface Props {
	towers?: DraftBatchTower[];
	locations?: DisciplineLocation[];
	adjustments?: DisciplineAdjustment[];
	disciplines?: DraftBatchDiscipline[];
	limitReached?: boolean;
	marked?: string[];
	onCreateDiscipline?: ReturnType<typeof vi.fn<Create>>;
	opener?: HTMLElement | null;
}

function show({
	towers = [TOWER_A, TOWER_B],
	locations = LOCATIONS,
	adjustments = [],
	disciplines = DISCIPLINES,
	limitReached = false,
	marked,
	onCreateDiscipline = vi.fn<Create>(() => undefined),
	opener = null,
}: Props = {}) {
	const onApply = vi.fn<(adjustment: AppliedAdjustment) => void>();
	const onClose = vi.fn();

	function Host() {
		const [known, setKnown] = useState(disciplines);
		const [open, setOpen] = useState(true);
		if (!open) return null;
		return (
			<DraftDisciplineBatchDialog
				towers={towers}
				locations={locations}
				adjustments={adjustments}
				disciplines={known}
				limitReached={limitReached}
				marked={marked}
				onCreateDiscipline={async (created) => {
					const refusal = await onCreateDiscipline(created);
					if (!refusal) {
						setKnown((current) => [
							...current,
							{ ...created, type: "extra" as const },
						]);
					}
					return refusal;
				}}
				onApply={onApply}
				onClose={() => {
					onClose();
					setOpen(false);
				}}
				returnFocus={() => opener}
			/>
		);
	}

	render(<Host />);
	return { onApply, onClose, onCreateDiscipline };
}

const batch = () => screen.getByRole("dialog", { name: "Disciplinas em lote" });
const where = () => within(batch()).getByRole("radiogroup", { name: "Onde" });
const choice = (name: string) => within(where()).getByRole("radio", { name });
const applyButton = () =>
	within(batch()).getByRole("button", { name: /^Aplicar/ });
const box = (name: string) => within(batch()).getByRole("checkbox", { name });
const select = (name: string) =>
	within(batch()).getByRole("combobox", { name });
const optionNames = (name: string) =>
	within(select(name))
		.getAllByRole("option")
		.map((option) => option.textContent);

afterEach(() => {
	vi.unstubAllGlobals();
	sessionStorage.clear();
	localStorage.clear();
});

describe("the draft mode of the Disciplinas em lote dialog", () => {
	test("offers Um andar and Uma torre, and no Locais", () => {
		show();

		expect(
			within(where())
				.getAllByRole("radio")
				.map((radio) => radio.textContent),
		).toEqual(["Um andar", "Uma torre"]);
		expect(choice("Um andar")).toBeChecked();
		expect(
			within(batch()).getByText(
				"O lote muda as unidades e áreas comuns dali. A lista do próprio andar ou torre não muda.",
			),
		).toBeInTheDocument();
	});

	test("offers only the towers and floors it received", async () => {
		show();

		expect(optionNames("Torre")).toEqual(["Torre A", "Torre B"]);
		expect(optionNames("Andar")).toEqual(["1º andar", "2º andar"]);

		await user.selectOptions(select("Torre"), "Torre B");

		expect(optionNames("Andar")).toEqual(["Térreo"]);
	});

	test("hides the Torre selector with a single tower", () => {
		show({ towers: [TOWER_A] });

		expect(
			within(batch()).queryByRole("combobox", { name: "Torre" }),
		).not.toBeInTheDocument();
		expect(select("Andar")).toBeInTheDocument();
	});

	test("hides the Andar selector under Uma torre", async () => {
		show();

		await user.click(choice("Uma torre"));

		expect(
			within(batch()).queryByRole("combobox", { name: "Andar" }),
		).not.toBeInTheDocument();
		expect(select("Torre")).toBeInTheDocument();
	});

	test("has no Marcados option without marked addresses", () => {
		show({ marked: [] });

		expect(
			within(where()).queryByRole("radio", { name: /^Marcados/ }),
		).not.toBeInTheDocument();
	});

	test("chooses Marcados (3) when three addresses are marked", () => {
		show({ marked: ["101", "201", "garage"] });

		expect(choice("Marcados (3)")).toBeChecked();
		expect(
			within(batch()).getByText("Os 3 locais marcados na prévia."),
		).toBeInTheDocument();
		expect(applyButton()).toHaveTextContent("Aplicar a 3 locais");
	});

	test("says the single marked place in the singular", () => {
		show({ marked: ["101"] });

		expect(choice("Marcados (1)")).toBeChecked();
		expect(
			within(batch()).getByText("O local marcado na prévia."),
		).toBeInTheDocument();
		expect(applyButton()).toHaveTextContent("Aplicar a 1 local");
	});

	test("applies the marked addresses as they came", async () => {
		const { onApply } = show({ marked: ["201", "garage", "101"] });

		await user.click(box("Piscina"));
		await user.click(applyButton());

		expect(onApply).toHaveBeenCalledWith({
			target: { kind: "marked" },
			addresses: ["201", "garage", "101"],
			on: ["pool"],
			off: [],
		});
	});

	test("starts with the disciplines that apply to the whole project checked and leaves Geral out", () => {
		show();

		expect(box("Hidráulica")).toBeChecked();
		expect(box("Elétrica")).toBeChecked();
		expect(box("Pintura")).toBeChecked();
		expect(box("Piscina")).not.toBeChecked();
		expect(box("Gesso")).not.toBeChecked();
		expect(
			within(batch()).queryByRole("checkbox", { name: "Geral" }),
		).not.toBeInTheDocument();
	});

	test("Um andar applies to the units and common areas of the chosen floor", async () => {
		const { onApply } = show();

		await user.selectOptions(select("Andar"), "2º andar");
		await user.click(box("Piscina"));
		await user.click(applyButton());

		expect(onApply).toHaveBeenCalledWith(
			expect.objectContaining({
				target: { kind: "floor", floor: "a-2" },
				addresses: ["201", "hall-2"],
			}),
		);
	});

	test("Um andar follows the chosen tower", async () => {
		const { onApply } = show();

		await user.selectOptions(select("Torre"), "Torre B");
		await user.click(box("Piscina"));
		await user.click(applyButton());

		expect(onApply).toHaveBeenCalledWith(
			expect.objectContaining({
				target: { kind: "floor", floor: "b-0" },
				addresses: ["b-001"],
			}),
		);
	});

	test("Uma torre applies to its floors and its own common areas, without the common area of the project", async () => {
		const { onApply } = show();

		await user.click(choice("Uma torre"));
		await user.click(box("Piscina"));
		await user.click(applyButton());

		expect(onApply).toHaveBeenCalledWith(
			expect.objectContaining({
				target: { kind: "tower", tower: "a" },
				addresses: ["party-room", "101", "102", "201", "hall-2"],
			}),
		);
	});

	test("closes after applying", async () => {
		const { onClose } = show();

		await user.click(box("Piscina"));
		await user.click(applyButton());

		expect(onClose).toHaveBeenCalledTimes(1);
	});

	test("says how many places it applies to", async () => {
		show();

		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");

		await user.click(choice("Uma torre"));
		expect(applyButton()).toHaveTextContent("Aplicar a 5 locais");

		await user.selectOptions(select("Torre"), "Torre B");
		expect(applyButton()).toHaveTextContent("Aplicar a 1 local");
		expect(applyButton()).not.toHaveTextContent("locais");
	});

	test("turns Aplicar off when nothing is reached", async () => {
		const { onApply } = show({
			locations: [LOCATIONS[0] as DisciplineLocation],
		});

		await user.click(box("Piscina"));
		expect(applyButton()).toHaveTextContent(/^Aplicar$/);
		expect(applyButton()).toBeDisabled();
		await user.click(applyButton());

		expect(onApply).not.toHaveBeenCalled();
		expect(
			within(batch()).getByText("Este andar não tem unidade nem área comum."),
		).toBeInTheDocument();
	});

	test("says an empty tower has nothing to reach", async () => {
		show({ locations: [LOCATIONS[0] as DisciplineLocation] });

		await user.click(choice("Uma torre"));

		expect(
			within(batch()).getByText("Esta torre não tem unidade nem área comum."),
		).toBeInTheDocument();
		expect(applyButton()).toBeDisabled();
	});

	test("says there is no tower when the project has none", () => {
		show({ towers: [], locations: [LOCATIONS[0] as DisciplineLocation] });

		expect(
			within(batch()).getByText("Esta obra ainda não tem torre."),
		).toBeInTheDocument();
		expect(applyButton()).toBeDisabled();
	});

	test("Nova disciplina comes back to the batch with the boxes as they were and the new one checked and sent as on", async () => {
		const { onApply, onCreateDiscipline } = show();

		await user.click(box("Pintura"));
		await user.click(box("Gesso"));
		await user.click(
			within(batch()).getByRole("button", { name: "Nova disciplina" }),
		);
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Piscina térmica",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Só onde for ligada" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).not.toBeInTheDocument(),
		);
		const created = onCreateDiscipline.mock.calls[0]?.[0];
		expect(created).toEqual({
			id: expect.any(String),
			name: "Piscina térmica",
			appliesEverywhere: false,
		});
		expect(box("Piscina térmica")).toBeChecked();
		expect(box("Pintura")).not.toBeChecked();
		expect(box("Gesso")).toBeChecked();
		expect(box("Hidráulica")).toBeChecked();
		expect(box("Piscina")).not.toBeChecked();

		await user.click(applyButton());

		expect(onApply).toHaveBeenCalledWith(
			expect.objectContaining({
				on: ["plaster", created?.id],
				off: ["painting"],
			}),
		);
	});

	test("keeps Nova disciplina open with the reason when the creation is refused", async () => {
		show({
			onCreateDiscipline: vi.fn<Create>(() => ({ limitReached: true })),
		});

		await user.click(
			within(batch()).getByRole("button", { name: "Nova disciplina" }),
		);
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Telhado",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Na obra toda" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));

		expect(
			await within(creating).findByText(
				"Esta obra já tem 10 disciplinas extras, o máximo.",
			),
		).toBeInTheDocument();
	});

	test("replaces Nova disciplina with the limit sentence at the ceiling", () => {
		show({ limitReached: true });

		expect(
			within(batch()).queryByRole("button", { name: "Nova disciplina" }),
		).not.toBeInTheDocument();
		expect(
			within(batch()).getByText(
				"Esta obra já tem 10 disciplinas extras, o máximo.",
			),
		).toBeInTheDocument();
	});

	test("sends no request and keeps nothing for an expired session", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		const { onCreateDiscipline } = show({ marked: ["101"] });

		await user.click(box("Piscina"));
		await user.click(
			within(batch()).getByRole("button", { name: "Nova disciplina" }),
		);
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Telhado",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Na obra toda" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));
		await waitFor(() => expect(onCreateDiscipline).toHaveBeenCalled());
		await user.click(applyButton());

		expect(fetchMock).not.toHaveBeenCalled();
		expect(sessionStorage).toHaveLength(0);
		expect(localStorage).toHaveLength(0);
	});

	describe("focus", () => {
		test("closing the batch gives the focus back to whoever opened it", async () => {
			const opener = document.createElement("button");
			document.body.append(opener);
			show({ opener });

			await user.click(
				within(batch()).getByRole("button", { name: "Cancelar" }),
			);

			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).not.toBeInTheDocument();
			expect(opener).toHaveFocus();
			opener.remove();
		});

		test("closing Nova disciplina gives the focus back to its button inside the batch", async () => {
			show();

			await user.click(
				within(batch()).getByRole("button", { name: "Nova disciplina" }),
			);
			await user.click(
				within(
					screen.getByRole("dialog", { name: "Nova disciplina" }),
				).getByRole("button", { name: "Cancelar" }),
			);

			await waitFor(() =>
				expect(
					within(batch()).getByRole("button", { name: "Nova disciplina" }),
				).toHaveFocus(),
			);
		});
	});
});

describe("what the draft batch shows and sends, after the ruling that a batch changes only what the person touched (ADR 0099)", () => {
	const FLOOR_ONE_WITHOUT_PLUMBING: DisciplineAdjustment = {
		addresses: ["101", "102"],
		on: [],
		off: ["plumbing"],
	};
	const mixed = (name: string) => {
		const found = box(name);
		const detail = document.getElementById(
			found.getAttribute("aria-describedby") ?? "",
		);
		return [found.getAttribute("aria-checked"), detail?.textContent];
	};

	test("shows a box checked where the discipline is on at every place of the target, empty where at none, and a dash with how many where it varies", async () => {
		show({ adjustments: [FLOOR_ONE_WITHOUT_PLUMBING] });

		expect(box("Hidráulica")).not.toBeChecked();
		expect(box("Elétrica")).toBeChecked();

		await user.click(choice("Uma torre"));

		expect(mixed("Hidráulica")).toEqual(["mixed", "Ligada em 3 de 5 locais."]);
		expect(box("Elétrica")).toBeChecked();
		expect(box("Pintura")).toBeChecked();
		expect(box("Piscina")).not.toBeChecked();
	});

	test("sends only the discipline the person touched, so an earlier floor adjustment keeps Hidráulica off at its units", async () => {
		const { onApply } = show({ adjustments: [FLOOR_ONE_WITHOUT_PLUMBING] });

		await user.click(choice("Uma torre"));
		await user.click(box("Pintura"));
		await user.click(applyButton());

		expect(onApply).toHaveBeenCalledWith({
			target: { kind: "tower", tower: "a" },
			addresses: ["party-room", "101", "102", "201", "hall-2"],
			on: [],
			off: ["painting"],
		});
	});

	test("turns a dash on everywhere with one tap, off everywhere with the second, and back to as it was with the third", async () => {
		const { onApply } = show({ adjustments: [FLOOR_ONE_WITHOUT_PLUMBING] });
		await user.click(choice("Uma torre"));

		await user.click(box("Hidráulica"));
		expect(box("Hidráulica")).toBeChecked();
		expect(applyButton()).toBeEnabled();

		await user.click(box("Hidráulica"));
		expect(box("Hidráulica")).not.toBeChecked();
		expect(box("Hidráulica")).not.toBePartiallyChecked();

		await user.click(box("Hidráulica"));
		expect(box("Hidráulica")).toBePartiallyChecked();
		expect(applyButton()).toBeDisabled();

		await user.click(box("Hidráulica"));
		await user.click(applyButton());
		expect(onApply).toHaveBeenCalledWith(
			expect.objectContaining({ on: ["plumbing"], off: [] }),
		);
	});

	test("keeps Aplicar off until a box changes something", async () => {
		show();

		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");
		expect(applyButton()).toBeDisabled();

		await user.click(box("Pintura"));
		expect(applyButton()).toBeEnabled();

		await user.click(box("Pintura"));
		expect(applyButton()).toBeDisabled();
	});

	test("rereads the boxes the person did not touch when the floor changes, and keeps the ones touched", async () => {
		const { onApply } = show({ adjustments: [FLOOR_ONE_WITHOUT_PLUMBING] });

		await user.click(box("Pintura"));
		expect(box("Hidráulica")).not.toBeChecked();

		await user.selectOptions(select("Andar"), "2º andar");

		expect(box("Hidráulica")).toBeChecked();
		expect(box("Pintura")).not.toBeChecked();
		await user.click(applyButton());
		expect(onApply).toHaveBeenCalledWith({
			target: { kind: "floor", floor: "a-2" },
			addresses: ["201", "hall-2"],
			on: [],
			off: ["painting"],
		});
	});
});
