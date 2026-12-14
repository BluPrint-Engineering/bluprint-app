import { focusManager } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	createButton,
	EVERYWHERE,
	fill,
	open,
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

	test("created from the tower, the floor below keeps it off and the unit has it on", async () => {
		const server = serverFor();
		await open(server.handler, server.towerA.id, "Torre A");
		await screen.findByText("2 de 2");
		await fill("Gesso", EVERYWHERE);
		await user.click(createButton());
		expect(await screen.findByText("3 de 3")).toBeInTheDocument();

		await user.click(screen.getByRole("link", { name: "2º andar" }));
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		expect(await screen.findByText("2 de 3")).toBeInTheDocument();
		expect(screen.getByRole("checkbox", { name: "Gesso" })).not.toBeChecked();
	});
});
