import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	checkedNames,
	createTinta,
	createTintaWhileHeld,
	detailOf,
	disciplinesRead,
	inside,
	isSubtreeRead,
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

describe("what the batch reads again, and when (ADR 0099)", () => {
	test.each<["floor" | "Garagem", string]>([
		["floor", "the units and common areas of the floor"],
		["Garagem", "the Garagem's own list"],
	])(
		"on a %s, returns from creating a discipline saying it is reading until it reads %s again, then one tap turns the new one off everywhere",
		async (opened) => {
			const server = serverFor();
			const [locationId, title, target] =
				opened === "floor"
					? ([
							server.second.id,
							"2º andar",
							{ type: "floor", locationId: server.second.id },
						] as const)
					: ([
							server.garagem.id,
							"Garagem",
							{ type: "locations", locationIds: [server.garagem.id] },
						] as const);
			const release = await createTintaWhileHeld(
				server,
				locationId,
				title,
				(url) =>
					opened === "floor"
						? isSubtreeRead(url)
						: url.pathname ===
							`/api/projects/${OBRA.id}/locations/${locationId}`,
			);
			release();
			expect(await disciplinesRead()).toBeVisible();

			expect(box("Tinta")).toBeChecked();
			await toggle("Tinta");
			await user.click(applyButton());

			await screen.findByText(/^Disciplinas aplicadas a/);
			expect(server.received).toEqual([
				{ target, on: [], off: [server.idOf("Tinta")] },
			]);
		},
	);

	test("tells the read failed when it cannot read again after creating a discipline, and keeps Aplicar off until it can", async () => {
		const server = serverFor();
		let failing = false;
		const flaky: ApiHandler = (url, init) =>
			failing && isSubtreeRead(url)
				? Promise.reject(new TypeError("Failed to fetch"))
				: server.handler(url, init);
		stubApi(signedIn, { api: flaky });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		await toggle("Gesso");
		failing = true;

		await createTinta();

		expect(
			await screen.findByText(
				"Não deu para ler as disciplinas destes locais. Confira a conexão e tente de novo.",
			),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();
		failing = false;
		await user.click(inside().getByRole("button", { name: "Tentar de novo" }));
		expect(await disciplinesRead()).toBeVisible();
		expect(checkedNames()).toEqual([
			"Hidráulica",
			"Elétrica",
			"Gesso",
			"Tinta",
		]);
	});

	test("reads the tower only once a location other than the one it was opened from is marked", async () => {
		const server = serverFor();
		const reads: string[] = [];
		const counting: ApiHandler = (url, init) => {
			if (isSubtreeRead(url)) reads.push(url.pathname);
			return server.handler(url, init);
		};
		stubApi(signedIn, { api: counting });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();

		expect(checkedNames()).toEqual(["201", "Hidráulica", "Elétrica", "Gesso"]);
		expect(reads).toEqual([]);

		await toggle("202");

		expect(await disciplinesRead()).toBeVisible();
		expect(reads).toEqual([
			`/api/projects/${OBRA.id}/locations/${server.towerA.id}/subtree-disciplines`,
		]);
		expect(detailOf("Gesso")).toBe("Ligada em 1 de 2 locais.");
	});
});
