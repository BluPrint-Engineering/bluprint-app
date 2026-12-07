import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	cardButton,
	createTinta,
	disciplinesRead,
	expectReading,
	inside,
	OBRA,
	openFromCard,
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

describe("what the batch waits for when the connection drops after creating a discipline (ADR 0099)", () => {
	test.each<[string, boolean, boolean]>([
		["the unit alone", false, false],
		["the unit and 202", true, false],
		["the unit alone, closed and opened again", false, true],
		["the unit and 202, closed and opened again", true, true],
	])(
		"says it is reading %s until the unit is read again after the connection returns",
		async (_, withNeighbour, reopened) => {
			const server = serverFor();
			const ownRead = `/api/projects/${OBRA.id}/locations/${server.unit201.id}`;
			let release: () => void = () => {};
			let held: Promise<void> | undefined;
			let asked = false;
			const dropping: ApiHandler = (url, init) => {
				const reply = server.handler(url, init);
				if (init?.method === "POST" && url.pathname.endsWith("/disciplines")) {
					onlineManager.setOnline(false);
				}
				if (!held || url.pathname !== ownRead || !reply) return reply;
				asked = true;
				return held.then(() => reply);
			};
			stubApi(signedIn, { api: dropping });
			renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
			await screen.findByRole("heading", { level: 1, name: "201" });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await openFromCard();
			if (withNeighbour) await toggle("202");
			await disciplinesRead();

			await createTinta();

			await waitFor(expectReading);
			if (reopened) {
				await user.click(inside().getByRole("button", { name: "Cancelar" }));
				await waitFor(() =>
					expect(
						screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
					).toBeNull(),
				);
				await user.click(cardButton());
				if (withNeighbour) await toggle("202");
				await waitFor(expectReading);
			}
			held = new Promise<void>((resolve) => {
				release = resolve;
			});
			onlineManager.setOnline(true);
			await waitFor(() => expect(asked).toBe(true));
			expectReading();
			release();
			expect(await disciplinesRead()).toBeVisible();
			await toggle("Tinta");
			await user.click(applyButton());

			await screen.findByText(/^Disciplinas aplicadas a/);
			expect(server.received).toEqual([
				{
					target: {
						type: "locations",
						locationIds: [
							server.unit201.id,
							...(withNeighbour ? [server.unit202.id] : []),
						],
					},
					on: [],
					off: [server.idOf("Tinta")],
				},
			]);
		},
	);
});
