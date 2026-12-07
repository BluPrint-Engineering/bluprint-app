import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	cardButton,
	OBRA,
	open,
	openFromCard,
	serverFor,
	toggle,
	user,
} from "@/test/locationBatch";
import { nth } from "@/test/nth";
import { type ApiHandler, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("what the batch sends", () => {
	test("sends a floor with only the disciplines the person touched, and tells the number the server answered", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await toggle("Hidráulica", "Pintura", "Pintura");
		server.second.units.push({
			id: "0190b000-0000-7000-8000-00000000f204",
			name: "204",
			typology: null,
			changes: 0,
		});
		expect(applyButton()).toHaveTextContent("Aplicar a 4 locais");
		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 5 locais."),
		).toBeVisible();
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.second.id },
				on: [],
				off: [server.idOf("Hidráulica"), server.idOf("Pintura")],
			},
		]);
		expect(
			screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
		).not.toBeInTheDocument();
	});

	test("sends a tower", async () => {
		const server = serverFor();
		await open(server, server.towerA.id, "Torre A");
		await openFromCard();

		await toggle("Gesso");
		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 6 locais."),
		).toBeVisible();
		expect(server.received).toEqual([
			{
				target: { type: "tower", locationId: server.towerA.id },
				on: [server.idOf("Gesso")],
				off: [],
			},
		]);
	});

	test("sends the chosen locations in the order of the floor and refreshes the page it was opened from", async () => {
		const server = serverFor();
		await open(server, server.unit201.id, "201");
		await screen.findByText("3 de 4");
		await openFromCard();

		await toggle("202", "Hidráulica");
		expect(applyButton()).toHaveTextContent("Aplicar a 2 locais");
		await user.click(applyButton());

		expect(
			await screen.findByText("Disciplinas aplicadas a 2 locais."),
		).toBeVisible();
		expect(server.received).toEqual([
			{
				target: {
					type: "locations",
					locationIds: [server.unit201.id, server.unit202.id],
				},
				on: [],
				off: [server.idOf("Hidráulica")],
			},
		]);
		expect(await screen.findByText("2 de 4")).toBeInTheDocument();
		expect(
			screen.getByRole("checkbox", { name: "Hidráulica" }),
		).not.toBeChecked();
	});

	test("sends the Garagem as a chosen location together with the floor's", async () => {
		const server = serverFor();
		await open(server, server.garagem.id, "Garagem");
		await openFromCard();

		await toggle("Hall", "Gesso");
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 2 locais.");

		expect(server.received).toHaveLength(1);
		expect(nth(server.received, 0).target).toEqual({
			type: "locations",
			locationIds: [server.garagem.id, server.hall.id],
		});
	});

	test("names only the discipline the person touched when another person creates one meanwhile", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await toggle("Pintura");
		server.catalog.push(catalogDiscipline("Gesso cartonado"));
		focusManager.setFocused(false);
		focusManager.setFocused(true);
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 4 locais.");

		expect(nth(server.received, 0)).toEqual({
			target: { type: "floor", locationId: server.second.id },
			on: [server.idOf("Pintura")],
			off: [],
		});
	});

	test("sends once when Aplicar is tapped twice, showing Aplicando…", async () => {
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		const server = serverFor();
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			if (init?.method !== "POST" || !reply) return reply;
			return held.then(() => reply);
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await openFromCard();
		await toggle("Hidráulica");

		await user.dblClick(applyButton());

		expect(applyButton()).toHaveTextContent("Aplicando…");
		expect(applyButton()).toBeDisabled();
		release();
		await screen.findByText("Disciplinas aplicadas a 4 locais.");
		expect(server.received).toHaveLength(1);
	});
});
