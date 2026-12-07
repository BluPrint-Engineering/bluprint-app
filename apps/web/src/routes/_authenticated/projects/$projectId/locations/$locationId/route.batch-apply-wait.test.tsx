import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	disciplinesRead,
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

describe("what Aplicar waits for (ADR 0099)", () => {
	test("closes once the batch is saved without reading the tower again, refreshes the page, and the next batch reads it", async () => {
		const server = serverFor();
		const towerRead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		let holding = false;
		let towerReads = 0;
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			if (url.pathname !== towerRead || !reply) return reply;
			towerReads += 1;
			return holding ? held.then(() => reply) : reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await screen.findByText("3 de 4");
		await openFromCard();
		await toggle("202", "Hidráulica");
		holding = true;

		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 2 locais."),
		).toBeVisible();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).toBeNull(),
		);
		expect(await screen.findByText("2 de 4")).toBeInTheDocument();
		expect(towerReads).toBe(1);
		holding = false;
		release();
		await user.click(cardButton());
		await toggle("202");
		expect(await disciplinesRead()).toBeVisible();
		expect(box("Hidráulica")).toHaveAttribute("aria-checked", "false");
		expect(towerReads).toBe(2);
	});
});
