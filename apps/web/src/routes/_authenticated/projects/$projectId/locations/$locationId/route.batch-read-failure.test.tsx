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
	inside,
	OBRA,
	removeUnit,
	serverFor,
	toggle,
	turnOffAt,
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

describe("what the batch tells when the locations cannot be read again (ADR 0099)", () => {
	test("tells the read failed when the floor's locations cannot be read after Desfazer brings 203 back, and reads them again on Tentar de novo", async () => {
		const server = serverFor();
		await turnOffAt(server, server.unit203.id, "Hidráulica");
		const structurePath = `/api/projects/${OBRA.id}/structure`;
		let failing = false;
		const flaky: ApiHandler = (url, init) =>
			failing && url.pathname === structurePath && init?.method !== "POST"
				? Promise.reject(new TypeError("Failed to fetch"))
				: server.handler(url, init);
		stubApi(signedIn, { api: flaky });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await removeUnit("203");
		failing = true;

		await user.click(screen.getByRole("button", { name: "Desfazer" }));
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());

		expect(
			await inside().findByText(
				"Não deu para ler as disciplinas destes locais. Confira a conexão e tente de novo.",
			),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();
		failing = false;
		await user.click(inside().getByRole("button", { name: "Tentar de novo" }));

		expect(await disciplinesRead()).toBeVisible();
		expect(box("Hidráulica")).toBePartiallyChecked();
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
