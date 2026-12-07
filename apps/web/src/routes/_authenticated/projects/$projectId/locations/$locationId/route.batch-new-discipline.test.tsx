import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	checkedNames,
	createTintaWhileHeld,
	dialog,
	disciplinesRead,
	inside,
	isSubtreeRead,
	mode,
	open,
	openFromCard,
	serverFor,
	toggle,
	user,
} from "@/test/locationBatch";
import { nth } from "@/test/nth";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { setViewport } from "@/test/viewport";

const hiddenDialog = () =>
	screen.getByRole("dialog", { name: "Disciplinas em lote", hidden: true });

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("creating a discipline from inside the batch", () => {
	test("comes back with the target and the boxes as they were and the new one marked", async () => {
		const server = serverFor();
		await open(server, server.unit201.id, "201");
		await openFromCard();
		await toggle("202", "Hidráulica");

		await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Tinta",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Só onde for ligada" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));

		expect(await screen.findByText("Disciplina Tinta criada.")).toBeVisible();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).not.toBeInTheDocument(),
		);
		expect(mode("Locais")).toBeChecked();
		expect(checkedNames()).toEqual(["201", "202", "Elétrica", "Tinta"]);
		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");
		await waitFor(() =>
			expect(
				inside().getByRole("button", { name: "Nova disciplina" }),
			).toHaveFocus(),
		);

		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 2 locais.");
		expect(nth(server.received, 0)).toEqual({
			target: {
				type: "locations",
				locationIds: [server.unit201.id, server.unit202.id],
			},
			on: [server.idOf("Tinta")],
			off: [server.idOf("Hidráulica")],
		});
	});

	test("comes back without losing anything when the creation is cancelled", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();
		await user.click(mode("Um andar"));
		await toggle("Pintura");

		await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
		await user.click(
			within(screen.getByRole("dialog", { name: "Nova disciplina" })).getByRole(
				"button",
				{ name: "Cancelar" },
			),
		);

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).not.toBeInTheDocument(),
		);
		expect(
			within(hiddenDialog()).getByRole("radio", { name: "Um andar" }),
		).toBeChecked();
		expect(checkedNames()).toEqual(["Hidráulica", "Elétrica", "Pintura"]);
		await waitFor(() =>
			expect(
				inside().getByRole("button", { name: "Nova disciplina" }),
			).toHaveFocus(),
		);
		expect(server.received).toEqual([]);
	});

	test("returns focus to Nova disciplina of the batch when the creation is closed with Esc", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
		await screen.findByRole("dialog", { name: "Nova disciplina" });
		await user.keyboard("{Escape}");

		await waitFor(() =>
			expect(
				inside().getByRole("button", { name: "Nova disciplina" }),
			).toHaveFocus(),
		);
		expect(dialog()).toBeVisible();
	});

	test("replaces Nova disciplina with the limit sentence when the project has ten extras", async () => {
		const server = serverFor();
		for (let index = 0; index < 8; index += 1) {
			server.catalog.push(catalogDiscipline(`Extra ${index}`));
		}
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		expect(
			inside().getByText("Esta obra já tem 10 disciplinas extras, o máximo."),
		).toBeVisible();
		expect(
			inside().queryByRole("button", { name: "Nova disciplina" }),
		).not.toBeInTheDocument();
	});

	test("returns focus to the new discipline's box when creating it reaches the limit", async () => {
		const server = serverFor();
		for (let index = 0; index < 7; index += 1) {
			server.catalog.push(catalogDiscipline(`Extra ${index}`));
		}
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await user.click(inside().getByRole("button", { name: "Nova disciplina" }));
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Tinta",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Na obra toda" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).not.toBeInTheDocument(),
		);
		expect(
			inside().getByText("Esta obra já tem 10 disciplinas extras, o máximo."),
		).toBeVisible();
		await waitFor(() => expect(box("Tinta")).toHaveFocus());
		expect(box("Tinta")).toBeChecked();
	});

	test.each<[string, number, () => HTMLElement]>([
		[
			"Nova disciplina",
			0,
			() => inside().getByRole("button", { name: "Nova disciplina" }),
		],
		[
			"the new discipline's box when it reaches the limit",
			7,
			() => box("Tinta"),
		],
	])(
		"keeps the focus in the batch while it reads after a discipline is created, then gives it to %s",
		async (_, extras, target) => {
			const server = serverFor();
			for (let index = 0; index < extras; index += 1) {
				server.catalog.push(catalogDiscipline(`Extra ${index}`));
			}
			const release = await createTintaWhileHeld(
				server,
				server.second.id,
				"2º andar",
				isSubtreeRead,
			);

			await waitFor(() => expect(inside().getByRole("status")).toHaveFocus());
			release();
			await disciplinesRead();
			await waitFor(() => expect(target()).toHaveFocus());
		},
	);
});
