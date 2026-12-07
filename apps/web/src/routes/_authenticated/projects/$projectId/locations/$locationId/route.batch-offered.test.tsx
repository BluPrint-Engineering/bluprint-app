import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { OBRA, open, serverFor, user } from "@/test/locationBatch";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("where the batch is offered", () => {
	test("offers the item in the menu of a floor and a tower, never in the menu of a row", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");

		await user.click(
			await screen.findByRole("button", { name: "Ações da unidade 201" }),
		);
		await screen.findByRole("menuitem", { name: "Renomear" });
		expect(
			screen.queryByRole("menuitem", { name: "Disciplinas em lote" }),
		).not.toBeInTheDocument();
		await user.keyboard("{Escape}");

		await user.click(screen.getByRole("button", { name: "Ações do andar" }));
		expect(
			await screen.findByRole("menuitem", { name: "Disciplinas em lote" }),
		).toBeVisible();
	});

	test("offers nothing in a delivered project", async () => {
		const server = serverFor({ summary: { ...OBRA, status: "delivered" } });
		stubApi(signedIn, { api: server.handler });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await screen.findByText("Hidráulica · ligada");

		expect(
			screen.queryByRole("button", {
				name: "Aplicar às unidades e áreas comuns",
			}),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Ações do andar" }),
		).not.toBeInTheDocument();
	});
});
