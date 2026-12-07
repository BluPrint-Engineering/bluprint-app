import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	checkedNames,
	inside,
	OBRA,
	open,
	openFromCard,
	type Server,
	serverFor,
	toggle,
	user,
} from "@/test/locationBatch";
import { nth } from "@/test/nth";
import { type ApiHandler, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { setViewport } from "@/test/viewport";

function response(status: number, body: object) {
	return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("what the batch refuses", () => {
	test("tells that nothing changed, reloads the structure and keeps the surviving locations marked when one is gone", async () => {
		const server = serverFor();
		await open(server, server.unit201.id, "201");
		await openFromCard();
		await toggle("202", "203", "Hidráulica");
		expect(applyButton()).toHaveTextContent("Aplicar a 3 locais");

		server.second.units.splice(1, 1);
		await user.click(applyButton());

		const alert = await inside().findByRole("alert");
		expect(alert).toHaveTextContent("Nada mudou");
		expect(alert).toHaveTextContent(
			"Um dos locais marcados não existe mais. Confira a lista e aplique de novo.",
		);
		await waitFor(() =>
			expect(inside().queryByRole("checkbox", { name: "202" })).toBeNull(),
		);
		expect(box("201")).toBeChecked();
		expect(box("203")).toBeChecked();
		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");
		expect(applyButton()).toBeEnabled();
	});

	test("drops the este local row and keeps the floor's marked when the area it was opened from is gone", async () => {
		const server = serverFor();
		await open(server, server.garagem.id, "Garagem");
		await openFromCard();
		await toggle("Hall", "Gesso");
		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");

		server.structure.commonAreas.splice(0, 1);
		await user.click(applyButton());

		expect(await inside().findByRole("alert")).toHaveTextContent(
			"Um dos locais marcados não existe mais. Confira a lista e aplique de novo.",
		);
		await waitFor(() =>
			expect(
				inside().queryByRole("checkbox", { name: "Garagem · este local" }),
			).toBeNull(),
		);
		expect(box("Hall")).toBeChecked();
		expect(applyButton()).toHaveTextContent("Aplicar a 1 local");

		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 1 local.");
		expect(nth(server.received, 1).target).toEqual({
			type: "locations",
			locationIds: [server.hall.id],
		});
	});

	test("tells to check the connection and stays as it was when there is no answer", async () => {
		const server = serverFor();
		let lost = false;
		const lossy: ApiHandler = (url, init) => {
			if (init?.method === "POST" && !lost) {
				lost = true;
				return Promise.reject(new TypeError("Failed to fetch"));
			}
			return server.handler(url, init);
		};
		stubApi(signedIn, { api: lossy });
		renderAt(`/projects/${OBRA.id}/locations/${server.unit201.id}`);
		await screen.findByRole("heading", { level: 1, name: "201" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		await toggle("202", "Pintura");

		await user.click(applyButton());

		const alert = await inside().findByRole("alert");
		expect(alert).toHaveTextContent("Nada mudou");
		expect(alert).toHaveTextContent("Confira a conexão e tente de novo.");
		expect(checkedNames()).toEqual([
			"201",
			"202",
			"Hidráulica",
			"Elétrica",
			"Pintura",
		]);
		expect(applyButton()).toBeEnabled();

		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 2 locais."),
		).toBeVisible();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).not.toBeInTheDocument(),
		);
	});

	test("tells nothing for a delivered project and closes with the page", async () => {
		const server: Server = serverFor({
			answer: () => {
				server.current.summary = { ...OBRA, status: "delivered" };
				return response(409, {
					type: "about:blank",
					title: "Conflict",
					status: 409,
					code: "PROJECT_DELIVERED",
				});
			},
		});
		await open(server, server.second.id, "2º andar");
		await openFromCard();
		await toggle("Hidráulica");

		await user.click(applyButton());

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
			).not.toBeInTheDocument(),
		);
	});
});
