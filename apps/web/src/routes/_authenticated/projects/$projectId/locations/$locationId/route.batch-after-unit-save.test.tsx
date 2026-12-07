import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	detailOf,
	OBRA,
	openFromCard,
	serverFor,
	toggle,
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

describe("what the batch reads after a unit's own discipline is saved (ADR 0099)", () => {
	test("reads the floor again when Hidráulica turned off on the unit's page is saved after the floor batch opened, and one tap turns it back on", async () => {
		const server = serverFor();
		const unitWrite = `/api/projects/${OBRA.id}/locations/${server.unit201.id}/disciplines/${server.idOf("Hidráulica")}`;
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		let asked = false;
		const slow: ApiHandler = (url, init) => {
			if (url.pathname !== unitWrite) return server.handler(url, init);
			asked = true;
			return held.then(() => server.handler(url, init) ?? json({}));
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await waitFor(() => expect(cardButton()).toBeEnabled());

		await user.click(screen.getByRole("checkbox", { name: "Hidráulica" }));
		await waitFor(() => expect(asked).toBe(true));
		await user.click(screen.getByRole("link", { name: "2º andar" }));
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		expect(box("Hidráulica")).toBeChecked();
		release();

		await waitFor(() => expect(box("Hidráulica")).toBePartiallyChecked());
		expect(detailOf("Hidráulica")).toBe("Ligada em 3 de 4 locais.");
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
