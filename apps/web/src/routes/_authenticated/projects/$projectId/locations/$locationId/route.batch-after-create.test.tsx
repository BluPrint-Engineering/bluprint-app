import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	createTinta,
	disciplinesRead,
	expectReading,
	isSubtreeRead,
	OBRA,
	openFromCard,
	select,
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

describe("what the batch reads after a discipline is created (ADR 0099)", () => {
	test("drops a read of another tower that started before a discipline was created, so going back to it shows the new one everywhere", async () => {
		const server = serverFor({ secondTower: true });
		const towerARead = `/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`;
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		let holding = true;
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			return holding && url.pathname === towerARead && reply
				? held.then(() => reply)
				: reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());
		await waitFor(expectReading);
		await user.selectOptions(select("Torre"), server.towerB.id);
		await disciplinesRead();
		await createTinta();
		await disciplinesRead();
		holding = false;

		await user.selectOptions(select("Torre"), server.towerA.id);
		release();

		expect(await disciplinesRead()).toBeVisible();
		await toggle("Tinta");
		expect(applyButton()).toBeEnabled();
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
	test("reads the tower once after a discipline is created inside a floor batch", async () => {
		const server = serverFor();
		let created = false;
		let readsAfter = 0;
		const counting: ApiHandler = (url, init) => {
			if (init?.method === "POST" && url.pathname.endsWith("/disciplines")) {
				created = true;
			} else if (created && isSubtreeRead(url)) {
				readsAfter += 1;
			}
			return server.handler(url, init);
		};
		stubApi(signedIn, { api: counting });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();

		await createTinta();

		expect(await disciplinesRead()).toBeVisible();
		expect(box("Tinta")).toBeChecked();
		expect(readsAfter).toBe(1);
	});
});
