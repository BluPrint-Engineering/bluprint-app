import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	createTinta,
	detailOf,
	disciplinesRead,
	inside,
	isSubtreeRead,
	mode,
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

describe("what the batch waits for after creating a discipline (ADR 0099)", () => {
	test.each<[string, boolean]>([
		["the unit alone", false],
		["the unit and 202", true],
	])(
		"tells the read failed when it cannot read %s again, and turns the new one off once read",
		async (_, withNeighbour) => {
			const server = serverFor();
			const ownRead = `/api/projects/${OBRA.id}/locations/${server.unit201.id}`;
			let failing = false;
			const flaky: ApiHandler = (url, init) =>
				failing && url.pathname === ownRead
					? Promise.reject(new TypeError("Failed to fetch"))
					: server.handler(url, init);
			stubApi(signedIn, { api: flaky });
			renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
			await screen.findByRole("heading", { level: 1, name: "201" });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await openFromCard();
			if (withNeighbour) await toggle("202");
			await disciplinesRead();
			failing = true;

			await createTinta();

			expect(
				await screen.findByText(
					"Não deu para ler as disciplinas destes locais. Confira a conexão e tente de novo.",
				),
			).toBeVisible();
			expect(applyButton()).toBeDisabled();
			failing = false;
			await user.click(
				inside().getByRole("button", { name: "Tentar de novo" }),
			);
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

	test("reads the tower again when a floor is chosen after a discipline was created on the unit alone", async () => {
		const server = serverFor();
		let release: () => void = () => {};
		let held: Promise<void> | undefined;
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			return held && isSubtreeRead(url) && reply
				? held.then(() => reply)
				: reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		await toggle("202");
		await waitFor(() =>
			expect(detailOf("Gesso")).toBe("Ligada em 1 de 2 locais."),
		);
		await toggle("202");
		await createTinta();
		await disciplinesRead();
		held = new Promise<void>((resolve) => {
			release = resolve;
		});

		await user.click(mode("Um andar"));

		expect(inside().getByRole("status")).toHaveTextContent(
			"Lendo as disciplinas dos locais…",
		);
		expect(applyButton()).toBeDisabled();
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
