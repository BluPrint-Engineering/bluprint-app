import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	cardButton,
	dialog,
	disciplinesRead,
	open,
	openFromCard,
	serverFor,
	toggle,
	user,
} from "@/test/locationBatch";
import { setViewport } from "@/test/viewport";

async function openFromMenu(menu: string) {
	await user.click(await screen.findByRole("button", { name: menu }));
	await user.click(
		await screen.findByRole("menuitem", { name: "Disciplinas em lote" }),
	);
	await disciplinesRead();
	return dialog();
}

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("the focus after the batch closes", () => {
	const ENTRIES = [
		["the floor's card button", "floor", "card"],
		["the floor's menu item", "floor", "menu"],
		["the tower's card button", "tower", "card"],
		["the tower's menu item", "tower", "menu"],
		["the unit's card button", "unit", "card"],
		["the common area's card button", "area", "card"],
	] as const;

	test.each(ENTRIES)(
		"returns to %s on Cancelar, Esc and a successful apply",
		async (_label, page, entry) => {
			const server = serverFor();
			const target = {
				floor: {
					id: server.second.id,
					title: "2º andar",
					menu: "Ações do andar",
				},
				tower: {
					id: server.towerA.id,
					title: "Torre A",
					menu: "Ações da torre",
				},
				unit: { id: server.unit201.id, title: "201", menu: "" },
				area: { id: server.hall.id, title: "Hall", menu: "" },
			}[page];
			await open(server, target.id, target.title);
			const opener = () =>
				entry === "card"
					? cardButton()
					: screen.getByRole("button", { name: target.menu });
			const reopen = () =>
				entry === "card" ? openFromCard() : openFromMenu(target.menu);

			await reopen();
			await user.click(
				within(dialog()).getByRole("button", { name: "Cancelar" }),
			);
			await waitFor(() => expect(opener()).toHaveFocus());

			await reopen();
			await user.keyboard("{Escape}");
			await waitFor(() => expect(opener()).toHaveFocus());

			await reopen();
			await toggle("Hidráulica");
			await user.click(applyButton());
			await screen.findByText(/^Disciplinas aplicadas a \d+ (local|locais)\.$/);
			await waitFor(() => expect(opener()).toHaveFocus());
		},
		30_000,
	);
});
