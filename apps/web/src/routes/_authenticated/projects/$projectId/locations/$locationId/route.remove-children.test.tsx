import { act, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { build, obra, pathOf, pick, user } from "@/test/locationRemove";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("removing a location with children (R2)", () => {
	test("asks to confirm a floor, counting its units and common area, and says all of them go back to the reservation", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		await pick("Ações do andar", "Remover andar");

		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByRole("heading", { name: "Excluir o 9º andar?" }),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText(
				"O 9º andar não tem pins, plantas nem dados. As 4 unidades e a área comum dele também são excluídas.",
			),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText("As 5 unidades voltam para a reserva da obra."),
		).toBeInTheDocument();
		expect(api.removed).toEqual([]);
	});

	test("asks to confirm a tower, counting its floors, units and every common area under it", async () => {
		const { towerA, several } = build();
		stubApi(signedIn, { api: writableApi(obra(), several).handler });
		renderAt(pathOf(towerA.id));

		await pick("Ações da torre", "Remover torre");

		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByRole("heading", { name: "Excluir a Torre A?" }),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText(
				"A Torre A não tem pins, plantas nem dados. Os 2 andares, as 4 unidades e as 2 áreas comuns dela também são excluídos.",
			),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText("As 6 unidades voltam para a reserva da obra."),
		).toBeInTheDocument();
	});

	test("says the common area goes back to the reservation when it is all the floor holds", async () => {
		const tenth = floor("10º andar", [], ["Terraço"]);
		const towerA = tower("Torre A", [tenth]);
		stubApi(signedIn, {
			api: writableApi(obra(), structureOf([towerA])).handler,
		});
		renderAt(pathOf(tenth.id));

		await pick("Ações do andar", "Remover andar");

		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByText(
				"O 10º andar não tem pins, plantas nem dados. A área comum dele também é excluída.",
			),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText("A área comum volta para a reserva da obra."),
		).toBeInTheDocument();
	});

	test("asks to confirm a floor that looked empty when someone added a unit to it meanwhile", async () => {
		const { tenth, several } = build();
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(tenth.id));
		expect(
			await screen.findByRole("heading", { level: 1, name: "10º andar" }),
		).toBeInTheDocument();
		tenth.units.push(...floor("10º andar", ["1001"]).units);

		await pick("Ações do andar", "Remover andar");

		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByRole("heading", { name: "Excluir o 10º andar?" }),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText("A unidade volta para a reserva da obra."),
		).toBeInTheDocument();
		expect(api.removed).toEqual([]);
	});

	test("deletes after Excluir, goes up to the tower and says so without offering Desfazer", async () => {
		const { ninth, towerA, several } = build();
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await pick("Ações do andar", "Remover andar");
		const dialog = await screen.findByRole("alertdialog");

		await user.click(within(dialog).getByRole("button", { name: "Excluir" }));

		expect(await screen.findByText("9º andar excluído.")).toBeVisible();
		expect(
			await screen.findByRole("heading", { level: 1, name: "Torre A" }),
		).toBeInTheDocument();
		expect(api.removed).toEqual([ninth.id]);
		expect(towerA.floors.map(({ name }) => name)).toEqual(["10º andar"]);
		expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Desfazer" }),
		).not.toBeInTheDocument();
		await waitFor(() => expect(api.state.units.remaining).toBe(105));
	});

	test("deletes nothing with Cancelar or Escape", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await pick("Ações do andar", "Remover andar");
		let dialog = await screen.findByRole("alertdialog");

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		});
		await pick("Ações do andar", "Remover andar");
		dialog = await screen.findByRole("alertdialog");
		await user.keyboard("{Escape}");

		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		});
		expect(api.removed).toEqual([]);
		expect(
			screen.getByRole("heading", { level: 1, name: "9º andar" }),
		).toBeInTheDocument();
	});

	test("holds the dialog while it deletes: Excluindo… and nothing else to press", async () => {
		const { ninth, several } = build();
		let finish: (response: Response) => void = () => {};
		const pending = new Promise<Response>((resolve) => {
			finish = resolve;
		});
		const api = writableApi(obra(), several, { remove: () => pending });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await pick("Ações do andar", "Remover andar");
		const dialog = await screen.findByRole("alertdialog");

		await user.click(within(dialog).getByRole("button", { name: "Excluir" }));

		expect(
			await within(dialog).findByRole("button", { name: "Excluindo…" }),
		).toBeDisabled();
		expect(
			within(dialog).getByRole("button", { name: "Cancelar" }),
		).toBeDisabled();
		finish(
			new Response(
				JSON.stringify({
					outcome: "deleted",
					removed: { floors: 1, units: 4, commonAreas: 1 },
				}),
			),
		);
		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		});
	});

	test("keeps the confirmation open across a switch between the phone and desktop layouts", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		await pick("Ações do andar", "Remover andar");
		await screen.findByRole("alertdialog");

		act(() => setViewport("phone"));
		expect(await screen.findByRole("alertdialog")).toBeVisible();

		act(() => setViewport("desktop"));
		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByRole("heading", { name: "Excluir o 9º andar?" }),
		).toBeVisible();

		await user.click(within(dialog).getByRole("button", { name: "Excluir" }));
		await waitFor(() => {
			expect(api.removed).toEqual([ninth.id]);
		});
	});

	test("puts the action first on the phone", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, { api: writableApi(obra(), several).handler });
		setViewport("phone");
		renderAt(pathOf(ninth.id));

		await user.click(
			await screen.findByRole("button", { name: "Ações do andar" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Remover andar" }),
		);

		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog)
				.getAllByRole("button")
				.map((button) => button.textContent)
				.filter(Boolean),
		).toEqual(["Excluir", "Cancelar"]);
	});
});
