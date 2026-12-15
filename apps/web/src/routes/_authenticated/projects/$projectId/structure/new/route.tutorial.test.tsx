import { screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import {
	OBRA,
	open,
	pathFor,
	scenario,
	wizardApi,
} from "@/test/structureWizard";
import { stubVisibleLayout } from "@/test/tourLayout";
import { setViewport } from "@/test/viewport";

function tutorialApi(seen: string[]) {
	return (url: URL) =>
		url.pathname === "/api/me/tutorial" ? json({ seen }) : undefined;
}

const counter = (position: number, size: number) =>
	screen.findByRole("dialog", { name: `Tutorial · ${position} de ${size}` });

describe("the tutorial of the Montar estrutura wizard", () => {
	stubVisibleLayout();
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	test("opens the chapter of step 1 on a phone, aimed at parts that exist", async () => {
		setViewport("phone");
		open(combine(tutorialApi([]), wizardApi().handler));

		await counter(1, 3);

		for (const target of ["range", "finals", "help"]) {
			expect(document.querySelector(`[data-tour="${target}"]`)).not.toBeNull();
		}
		expect(screen.getByRole("button", { name: "Tutorial" })).toBeVisible();
	});

	test("has a fourth stop on a desktop, the preview panel", async () => {
		open(combine(tutorialApi([]), wizardApi().handler));

		await counter(1, 4);

		expect(document.querySelector('[data-tour="preview"]')).not.toBeNull();
	});

	test("opens the same chapter when adding floors to a tower", async () => {
		setViewport("phone");
		const { handler, towerB } = scenario({ remaining: 12 });
		open(combine(tutorialApi([]), handler), pathFor(towerB.id));

		await counter(1, 3);
	});

	test("does not open on a delivered obra", async () => {
		const { handler } = wizardApi({
			summary: {
				...OBRA,
				status: "delivered",
				delivery: { at: "2026-10-14T15:00:00.000Z", by: "Rafael Souza" },
			},
		});
		open(combine(tutorialApi([]), handler));

		await screen.findByText("A obra foi entregue");

		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.queryByRole("button", { name: "Tutorial" })).toBeNull();
	});
});
