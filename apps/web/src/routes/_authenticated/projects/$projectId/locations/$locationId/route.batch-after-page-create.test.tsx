import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	disciplinesRead,
	expectReading,
	inside,
	OBRA,
	serverFor,
	toggle,
	user,
} from "@/test/locationBatch";
import { type ApiHandler, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("what the batch reads after the page creates a discipline (ADR 0099)", () => {
	test("drops a tower read still on its way from a closed batch when the page creates a discipline, so the batch opened again shows the new one everywhere", async () => {
		const server = serverFor();
		const towerRead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		let holding = true;
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			return holding && url.pathname === towerRead && reply
				? held.then(() => reply)
				: reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());
		await waitFor(expectReading);
		await user.click(inside().getByRole("button", { name: "Cancelar" }));
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).toBeNull(),
		);

		await user.click(screen.getByRole("button", { name: "Nova disciplina" }));
		const creating = screen.getByRole("dialog", { name: "Nova disciplina" });
		await user.type(
			within(creating).getByRole("textbox", { name: "Nome" }),
			"Tinta",
		);
		await user.click(
			within(creating).getByRole("radio", { name: "Na obra toda" }),
		);
		await user.click(within(creating).getByRole("button", { name: "Criar" }));
		await screen.findByText("Disciplina Tinta criada.");
		holding = false;
		await user.click(cardButton());
		release();

		expect(await disciplinesRead()).toBeVisible();
		expect(box("Tinta")).toBeChecked();
		await toggle("Tinta");
		await user.click(applyButton());
		await screen.findByText(/^Disciplinas aplicadas a/);
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [],
				off: [server.idOf("Tinta")],
			},
		]);
	});
});
