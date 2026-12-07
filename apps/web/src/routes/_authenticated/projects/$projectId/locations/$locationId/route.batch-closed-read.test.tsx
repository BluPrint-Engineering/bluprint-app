import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	detailOf,
	disciplinesRead,
	expectReading,
	inside,
	OBRA,
	openFromCard,
	type Server,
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

describe("what the batch shows after it closes with a tower read on its way (ADR 0099)", () => {
	test.each<[string, (server: Server) => Promise<void>]>([
		[
			"Hidráulica is turned off on the unit's page",
			async (server) => {
				await user.click(inside().getByRole("button", { name: "Cancelar" }));
				await waitFor(() =>
					expect(
						screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
					).toBeNull(),
				);
				await user.click(screen.getByRole("checkbox", { name: "Hidráulica" }));
				await waitFor(() => expect(server.toggled).toHaveLength(1));
			},
		],
		[
			"a batch reduced to the unit turns Hidráulica off",
			async () => {
				await toggle("202");
				await disciplinesRead();
				await toggle("Hidráulica");
				await user.click(applyButton());
				await screen.findByText("Disciplinas aplicadas a 1 local.");
			},
		],
	])(
		"shows Hidráulica as varying on the floor after %s, and one tap turns it back on",
		async (_, write) => {
			const server = serverFor();
			const towerRead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
			let release: () => void = () => {};
			const held = new Promise<void>((resolve) => {
				release = resolve;
			});
			let holding = false;
			const slow: ApiHandler = (url, init) => {
				const reply = server.handler(url, init);
				return holding && url.pathname === towerRead && reply
					? held.then(() => reply)
					: reply;
			};
			stubApi(signedIn, { api: slow });
			renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
			await screen.findByRole("heading", { level: 1, name: "201" });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await openFromCard();
			holding = true;
			await toggle("202");
			await waitFor(expectReading);

			await write(server);
			holding = false;
			await user.click(screen.getByRole("link", { name: "2º andar" }));
			await screen.findByRole("heading", { level: 1, name: "2º andar" });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await user.click(cardButton());
			release();

			expect(await disciplinesRead()).toBeVisible();
			expect(box("Hidráulica")).toBePartiallyChecked();
			expect(detailOf("Hidráulica")).toBe("Ligada em 3 de 4 locais.");
			await toggle("Hidráulica");
			await user.click(applyButton());
			await screen.findByText("Disciplinas aplicadas a 4 locais.");
			expect(server.received.at(-1)).toEqual({
				target: { type: "floor", locationId: server.second.id },
				on: [server.idOf("Hidráulica")],
				off: [],
			});
		},
	);
});
