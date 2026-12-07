import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { build, obra, openDuplicate, pathOf } from "@/test/locationDuplicate";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";
import { setViewport } from "@/test/viewport";

describe("across a layout switch", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("keeps the duplicate dialog open when the window crosses the phone breakpoint", async () => {
		const { towerA, several } = build();
		stubApi(signedIn, { api: writableApi(obra(), several).handler });
		renderAt(pathOf(towerA.id));

		await openDuplicate("Ações da torre", "Duplicar torre");

		act(() => setViewport("phone"));
		expect(await screen.findByRole("dialog")).toBeVisible();
		act(() => setViewport("desktop"));
		expect(
			within(await screen.findByRole("dialog")).getByRole("heading", {
				name: "Duplicar a Torre A",
			}),
		).toBeVisible();
	});
});
