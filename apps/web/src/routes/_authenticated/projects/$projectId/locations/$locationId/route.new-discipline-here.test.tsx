import { LOCATION_NOT_FOUND } from "@bluprint/shared";
import { focusManager } from "@tanstack/react-query";
import { screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { problem } from "@/test/renderApp";
import {
	createButton,
	dialog,
	EVERYWHERE,
	fill,
	open,
	response,
	serverFor,
	user,
} from "@/test/structureApi/newDisciplineCard";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	focusManager.setFocused(undefined);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("Nova disciplina turns itself on where it was created", () => {
	test.each([
		["tower", "Torre A", EVERYWHERE],
		["tower", "Torre A", "Só onde for ligada"],
		["floor", "2º andar", EVERYWHERE],
		["floor", "2º andar", "Só onde for ligada"],
	] as const)(
		"a %s %s created with %j is on right there",
		async (_kind, title, choice) => {
			const server = serverFor();
			await open(
				server.handler,
				title === "Torre A" ? server.towerA.id : server.second.id,
				title,
			);
			await screen.findByText("2 de 2");

			await fill("Gesso", choice);
			await user.click(createButton());

			expect(await screen.findByText("3 de 3")).toBeInTheDocument();
			expect(screen.getByRole("checkbox", { name: "Gesso" })).toBeChecked();
		},
	);

	test("created from the tower, the floor keeps it off and the unit has it on", async () => {
		const server = serverFor();
		await open(server.handler, server.towerA.id, "Torre A");
		await screen.findByText("2 de 2");
		await fill("Gesso", EVERYWHERE);
		await user.click(createButton());
		expect(await screen.findByText("3 de 3")).toBeInTheDocument();
		expect(server.created).toEqual([
			{
				id: expect.any(String),
				name: "Gesso",
				appliesEverywhere: true,
				turnedOnAt: server.towerA.id,
			},
		]);

		await user.click(screen.getByRole("link", { name: "2º andar" }));
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		expect(await screen.findByText("2 de 3")).toBeInTheDocument();
		expect(screen.getByRole("checkbox", { name: "Gesso" })).not.toBeChecked();

		await user.click(await screen.findByRole("link", { name: /201/ }));
		await user.click(await screen.findByRole("radio", { name: "Local" }));
		await screen.findByRole("heading", { level: 1, name: "201" });
		expect(await screen.findByText("3 de 3")).toBeInTheDocument();
		expect(screen.getByRole("checkbox", { name: "Gesso" })).toBeChecked();
	});

	test("a refused creation announces no success and leaves nothing turned on", async () => {
		const server = serverFor({
			answer: () => new Response("{}", { status: 500 }),
		});
		await open(server.handler, server.towerA.id, "Torre A");
		await screen.findByText("2 de 2");

		await fill("Gesso", "Só onde for ligada");
		await user.click(createButton());

		expect(
			await within(dialog()).findByText(
				"Não foi possível criar a disciplina. Confira sua conexão e tente de novo.",
			),
		).toBeInTheDocument();
		expect(screen.queryByText("Disciplina Gesso criada.")).toBeNull();
		expect(screen.queryByRole("checkbox", { name: "Gesso" })).toBeNull();
		expect(screen.getByText("2 de 2")).toBeInTheDocument();
	});

	test("shows Local não encontrado when the location vanished while the form was open", async () => {
		let gone = false;
		const server = serverFor({
			answer: () => {
				gone = true;
				return response(404, {
					type: "about:blank",
					title: "Not Found",
					status: 404,
					code: LOCATION_NOT_FOUND,
				});
			},
		});
		await open(
			(url, init) => {
				if (gone && url.pathname.includes("/locations/")) {
					return problem(404, LOCATION_NOT_FOUND);
				}
				return server.handler(url, init);
			},
			server.towerA.id,
			"Torre A",
		);
		await screen.findByText("2 de 2");

		await fill("Gesso", "Só onde for ligada");
		await user.click(createButton());

		expect(
			await screen.findByRole("heading", { name: "Local não encontrado" }),
		).toBeInTheDocument();
		expect(screen.queryByText("Disciplina Gesso criada.")).toBeNull();
	});
});
