import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { subtreeDisciplinesQueryOptions } from "@/features/structure/api/disciplines";
import {
	applyButton,
	box,
	cardButton,
	detailOf,
	expectReading,
	OBRA,
	removeUnit,
	serverFor,
	toggle,
	turnOffAt,
	user,
} from "@/test/locationBatch";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("what the batch reads after a removed unit is brought back (ADR 0099)", () => {
	test("waits for a new tower read and the floor's locations when Desfazer brings 203 back with Hidráulica off, and one tap turns it on there", async () => {
		const server = serverFor();
		await turnOffAt(server, server.unit203.id, "Hidráulica");
		const towerRead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
		const structurePath = `/api/projects/${OBRA.id}/structure`;
		let releaseUndo: () => void = () => {};
		let releaseTower: () => void = () => {};
		let releaseList: () => void = () => {};
		let undoHeld: Promise<void> | undefined;
		let towerHeld: Promise<void> | undefined;
		let listHeld: Promise<void> | undefined;
		let listAsked = false;
		const slow: ApiHandler = (url, init) => {
			if (
				undoHeld &&
				init?.method === "POST" &&
				url.pathname === structurePath
			) {
				return undoHeld.then(() => server.handler(url, init) ?? json({}));
			}
			const reply = server.handler(url, init);
			if (!reply) return reply;
			if (towerHeld && url.pathname === towerRead) {
				return towerHeld.then(() => reply);
			}
			if (!listHeld || url.pathname !== structurePath) return reply;
			listAsked = true;
			return listHeld.then(() => reply);
		};
		stubApi(signedIn, { api: slow });
		const { queryClient } = renderAt(
			`/projects/${OBRA.id}/locations/${server.second.id}`,
		);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await removeUnit("203");
		undoHeld = new Promise<void>((resolve) => {
			releaseUndo = resolve;
		});
		towerHeld = new Promise<void>((resolve) => {
			releaseTower = resolve;
		});

		await user.click(screen.getByRole("button", { name: "Desfazer" }));
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());
		await waitFor(expectReading);
		towerHeld = undefined;
		listHeld = new Promise<void>((resolve) => {
			releaseList = resolve;
		});
		releaseUndo();
		await waitFor(() => expect(listAsked).toBe(true));
		releaseTower();
		const towerKey = subtreeDisciplinesQueryOptions(
			OBRA.id,
			server.towerA.id,
		).queryKey;
		await waitFor(() =>
			expect(queryClient.getQueryState(towerKey)?.status).toBe("success"),
		);
		expectReading();
		releaseList();

		await waitFor(() => expect(box("Hidráulica")).toBePartiallyChecked());
		expect(detailOf("Hidráulica")).toBe("Ligada em 3 de 4 locais.");
		expect(detailOf("Pintura")).toBe("Ligada em 3 de 4 locais.");
		await toggle("Hidráulica");
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 4 locais.");
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [server.idOf("Hidráulica")],
				off: [],
			},
		]);
	});
});
