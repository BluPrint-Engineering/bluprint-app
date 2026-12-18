import { PROJECT_DELIVERED } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OBRA, pathOf } from "@/test/locationPage";
import {
	geral,
	kitchen,
	openPlanScreen,
	type PinItem,
	pin,
	unit,
	water,
} from "@/test/planPins";
import { json, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const user = userEvent.setup({ delay: null });
const base = `/api/projects/${OBRA.id}`;
const path = `${pathOf(unit.id)}?plan=${geral.id}`;

afterEach(() => {
	localStorage.clear();
	resetStubsAndToasts();
	vi.restoreAllMocks();
});

function pinsOn(count: number): PinItem[] {
	return Array.from({ length: count }, (_, index) =>
		pin(geral, {
			title: `Pin ${index + 1}`,
			roomId: kitchen.id,
			contractorId: null,
			status: index === 0 ? "completed" : "pending",
		}),
	);
}

function open(
	pins: PinItem[],
	{
		role = "admin",
		answer,
	}: {
		role?: "admin" | "manager" | "assistant";
		answer?: () => Promise<Response> | undefined;
	} = {},
) {
	const writes: string[] = [];
	openPlanScreen(
		{
			plans: [geral, water],
			pins,
			summary: { ...OBRA, role },
			writes: (url, init) => {
				const method = init?.method ?? "GET";
				if (method === "GET") return undefined;
				writes.push(`${method} ${url.pathname} ${init?.body ?? ""}`.trim());
				const refused = answer?.();
				if (refused) return refused;
				if (method === "DELETE") {
					return Promise.resolve(new Response(null, { status: 204 }));
				}
				const { name } = JSON.parse(String(init?.body)) as { name: string };
				return json({ ...geral, name });
			},
		},
		path,
	);
	return writes;
}

async function openMenu() {
	await user.click(
		await screen.findByRole("button", {
			name: `Ações da planta ${geral.name}`,
		}),
	);
}

describe("the plan menu", () => {
	it("offers revision, rename and delete to a manager", async () => {
		open(pinsOn(2), { role: "manager" });
		await openMenu();
		const upload = await screen.findByRole("menuitem", {
			name: "Subir revisão",
		});
		expect(upload).toHaveAttribute(
			"href",
			expect.stringContaining(`discipline=${geral.disciplineId}`),
		);
		expect(upload).toHaveAttribute(
			"href",
			expect.stringContaining(`location=${unit.id}`),
		);
		expect(screen.getByRole("menuitem", { name: "Renomear" })).toBeEnabled();
		expect(
			screen.getByRole("menuitem", { name: "Apagar planta" }),
		).toBeEnabled();
	});

	it("shows an assistant the lock instead of delete when the plan has pins", async () => {
		open(pinsOn(2), { role: "assistant" });
		await openMenu();
		expect(
			await screen.findByRole("menuitem", {
				name: "Só o gerente apaga planta com pin",
			}),
		).toHaveAttribute("aria-disabled", "true");
		expect(
			screen.queryByRole("menuitem", { name: "Apagar planta" }),
		).toBeNull();
	});

	it("lets an assistant delete a plan without pins", async () => {
		open([], { role: "assistant" });
		await openMenu();
		expect(
			await screen.findByRole("menuitem", { name: "Apagar planta" }),
		).toBeEnabled();
	});

	it("counts the pins that leave with the plan and deletes it", async () => {
		const writes = open(pinsOn(3));
		await openMenu();
		await user.click(
			await screen.findByRole("menuitem", { name: "Apagar planta" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		expect(within(dialog).getByText("3 pins saem junto.")).toBeVisible();
		expect(
			within(dialog).getByText("As fotos e os comentários também."),
		).toBeVisible();
		await user.click(
			within(dialog).getByRole("button", { name: "Apagar planta" }),
		);
		await waitFor(() =>
			expect(writes).toEqual([`DELETE ${base}/plans/${geral.id}`]),
		);
		expect(
			await screen.findByText(`Planta ${geral.name} apagada.`),
		).toBeVisible();
		await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
	});

	it("says the plan has no pin", async () => {
		open([]);
		await openMenu();
		await user.click(
			await screen.findByRole("menuitem", { name: "Apagar planta" }),
		);
		expect(
			await within(await screen.findByRole("alertdialog")).findByText(
				"Ela não tem pin.",
			),
		).toBeVisible();
	});

	it("keeps the dialog open with a retry message when the delete fails", async () => {
		const writes = open([], { answer: () => problem(500, "INTERNAL_ERROR") });
		await openMenu();
		await user.click(
			await screen.findByRole("menuitem", { name: "Apagar planta" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		await user.click(
			within(dialog).getByRole("button", { name: "Apagar planta" }),
		);
		expect(
			await within(dialog).findByText(/Não foi possível apagar a planta/),
		).toBeVisible();
		expect(writes).toHaveLength(1);
	});

	it("sends the trimmed new name when renaming", async () => {
		const writes = open([]);
		await openMenu();
		await user.click(await screen.findByRole("menuitem", { name: "Renomear" }));
		const field = await screen.findByRole("textbox", { name: "Nome" });
		expect(field).toHaveValue(geral.name);
		await user.clear(field);
		await user.type(field, "  Planta revisada  ");
		await user.click(screen.getByRole("button", { name: "Salvar" }));
		await waitFor(() =>
			expect(writes).toEqual([
				`PATCH ${base}/plans/${geral.id} {"name":"Planta revisada"}`,
			]),
		);
	});

	it("refuses an empty name without sending anything", async () => {
		const writes = open([]);
		await openMenu();
		await user.click(await screen.findByRole("menuitem", { name: "Renomear" }));
		await user.clear(await screen.findByRole("textbox", { name: "Nome" }));
		await user.click(screen.getByRole("button", { name: "Salvar" }));
		expect(await screen.findByText("Escreva o nome da planta.")).toBeVisible();
		expect(writes).toEqual([]);
	});

	it("closes the rename and says why when the obra was delivered", async () => {
		open([], { answer: () => problem(409, PROJECT_DELIVERED) });
		await openMenu();
		await user.click(await screen.findByRole("menuitem", { name: "Renomear" }));
		const field = await screen.findByRole("textbox", { name: "Nome" });
		await user.type(field, " 2");
		await user.click(screen.getByRole("button", { name: "Salvar" }));
		expect(
			await screen.findByText(
				"A obra foi entregue: as plantas não podem mais ser alteradas.",
			),
		).toBeVisible();
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});
});
